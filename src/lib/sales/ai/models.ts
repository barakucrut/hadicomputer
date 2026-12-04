/** Model-card standard rates, checked 2026-12-04. Estimates, not provider invoices.
 * Short prompts only; no batch/fast/regional tiers, tools, or explicit cache writes.
 */
export const AI_MODELS = [
  {
    id: "gpt-6-luna",
    name: "GPT-6 Luna",
    provider: "openai",
    tier: "Hemat",
    input: 0.1,
    output: 0.5,
    source: "https://developers.openai.com/api/docs/models/gpt-6-luna",
  },
  {
    id: "claude-haiku-5-5",
    name: "Claude Haiku 5.5",
    provider: "anthropic",
    tier: "Hemat",
    input: 0.1,
    output: 0.5,
    source: "https://platform.claude.com/docs/en/models/haiku-5-5/overview",
  },
  {
    id: "gpt-6.1-terra",
    name: "GPT-6.1 Terra",
    provider: "openai",
    tier: "Pembanding kualitas",
    input: 1,
    output: 5,
    source: "https://developers.openai.com/api/docs/models/gpt-6.1-terra",
  },
  {
    id: "claude-sonnet-5-5",
    name: "Claude Sonnet 5.5",
    provider: "anthropic",
    tier: "Pembanding kualitas",
    input: 2,
    output: 10,
    source: "https://platform.claude.com/docs/en/models/sonnet-5-5/overview",
  },
] as const;
export type AiModel = (typeof AI_MODELS)[number];
export function findAiModel(id: unknown): AiModel | undefined {
  return AI_MODELS.find((m) => m.id === id);
}
export const MAX_OUTPUT_TOKENS = 1200;
export const PRICING_DATE = "2026-12-04";
export function estimateMicroUsd(
  model: { input: number; output: number },
  inputTokens: number,
  outputTokens: number,
) {
  // USD/1M tokens is numerically equal to microUSD/token. No cache discounts assumed.
  return Math.ceil(model.input * inputTokens + model.output * outputTokens);
}
export function usd(micro: number) {
  return `$${(micro / 1_000_000).toFixed(6)}`;
}
export const RATING_FIELDS = {
  accuracy: "Akurasi produk/harga",
  naturalness: "Bahasa natural",
  context: "Memahami kebutuhan",
  clarity: "Penjelasan / before–after relevan",
  restraint: "Sopan & tidak memaksa",
} as const;
export type Ratings = Record<keyof typeof RATING_FIELDS, number>;
export interface AiDraft {
  reply: string;
  summary: string;
  facts: string[];
  uncertainties: string[];
  nextStep: string;
  action: "REPLY" | "HANDOFF" | "STOP";
}
export interface AiRunView {
  id: string;
  profileId: string;
  leadId: string | null;
  mode: string;
  scenarioId: string | null;
  model: string;
  provider: string;
  status: string;
  contextHash: string;
  output: AiDraft | null;
  inputTokens: number | null;
  outputTokens: number | null;
  cachedTokens: number | null;
  estimatedMicroUsd: number | null;
  reservedMicroUsd: number;
  durationMs: number | null;
  error: string | null;
  ratings: Ratings | null;
  reviewNote: string | null;
  reviewedBy: string | null;
  createdAt: string;
}
export function parseDraft(value: unknown): AiDraft {
  if (!value || typeof value !== "object")
    throw new Error("Struktur draf AI tidak valid.");
  const b = value as Record<string, unknown>;
  const text = (key: string, max: number) => {
    if (typeof b[key] !== "string" || (b[key] as string).length > max)
      throw new Error("Draf AI tidak lengkap atau terlalu panjang.");
    return (b[key] as string).trim();
  };
  const array = (key: string) => {
    if (
      !Array.isArray(b[key]) ||
      b[key].length > 6 ||
      b[key].some((v: unknown) => typeof v !== "string" || v.length > 500)
    )
      throw new Error("Ringkasan AI tidak valid.");
    return b[key] as string[];
  };
  if (!["REPLY", "HANDOFF", "STOP"].includes(String(b.action)))
    throw new Error("Aksi draf AI tidak valid.");
  const draft = {
    reply: text("reply", 2000),
    summary: text("summary", 1000),
    facts: array("facts"),
    uncertainties: array("uncertainties"),
    nextStep: text("nextStep", 500),
    action: b.action as AiDraft["action"],
  };
  if (draft.action === "REPLY" && !draft.reply)
    throw new Error("Balasan AI kosong.");
  return draft;
}
export function parseRatings(value: unknown): Ratings {
  if (!value || typeof value !== "object")
    throw new Error("Penilaian wajib diisi.");
  const result = {} as Ratings;
  for (const key of Object.keys(RATING_FIELDS) as (keyof Ratings)[]) {
    const n = (value as Record<string, unknown>)[key];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 5)
      throw new Error("Nilai tiap kriteria harus 1–5.");
    result[key] = n;
  }
  return result;
}
/** Same-context paired human reviews only; cost cannot compensate for low quality. */
export function recommendModel(runs: AiRunView[]) {
  const reviewed = runs.filter(
    (r) =>
      r.mode === "LAB" &&
      r.status === "SUCCEEDED" &&
      r.ratings &&
      r.estimatedMicroUsd !== null,
  );
  const grouped = AI_MODELS.map((model) => ({
    model,
    runs: reviewed.filter((r) => r.model === model.id),
  }));
  const pairs = new Map<string, Set<string>>();
  for (const r of reviewed) {
    const key = `${r.profileId}:${r.scenarioId}:${r.contextHash}`;
    const models = pairs.get(key) ?? new Set<string>();
    models.add(r.model);
    pairs.set(key, models);
  }
  const results = grouped.map((group) => {
    const seen = new Set<string>();
    const sample = group.runs.filter((r) => {
      const key = `${r.profileId}:${r.scenarioId}:${r.contextHash}`;
      if ((pairs.get(key)?.size ?? 0) < 2 || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const values = sample.flatMap((r) => Object.values(r.ratings!));
    const score = values.length
      ? values.reduce((a, b) => a + b, 0) / values.length
      : 0;
    const scenarios = new Set(sample.map((r) => r.scenarioId)).size;
    const safe =
      sample.length > 0 &&
      sample.every(
        (r) =>
          Object.values(r.ratings!).every((v) => v >= 3) &&
          r.ratings!.accuracy >= 4,
      );
    const cost = sample.length
      ? sample.reduce((sum, r) => sum + r.estimatedMicroUsd!, 0) / sample.length
      : 0;
    return {
      id: group.model.id,
      count: sample.length,
      scenarios,
      score,
      cost,
      eligible: scenarios >= 3 && score >= 4 && safe,
      keys: [...seen].sort().join("|"),
    };
  });
  const tested = results.filter((r) => r.scenarios >= 3);
  const eligible =
    tested.length >= 2 && tested.every((r) => r.keys === tested[0].keys)
      ? tested.filter((r) => r.eligible)
      : [];
  // Require identical case coverage between contenders before comparing averages.
  const comparable = eligible;
  comparable.sort((a, b) => a.cost - b.cost || b.score - a.score);
  return {
    results: results.map(({ keys, ...r }) => r),
    winner: comparable[0]?.id ?? null,
  };
}
