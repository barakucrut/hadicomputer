import { MAX_OUTPUT_TOKENS, type AiModel } from "./models";
import { OUTPUT_SCHEMA } from "./scenarios";
export function providerReady(provider: string) {
  return !!(
    provider === "openai"
      ? process.env.OPENAI_API_KEY
      : process.env.ANTHROPIC_API_KEY
  )?.trim();
}
export class AiProviderError extends Error {
  constructor(
    public kind: "CONFIG" | "AUTH" | "RATE" | "MODEL" | "UPSTREAM" | "UNKNOWN",
  ) {
    super(
      {
        CONFIG: "API key provider belum diatur di server.",
        AUTH: "API key tidak diterima provider. Periksa konfigurasi server.",
        RATE: "Kuota atau batas request provider tercapai.",
        MODEL:
          "Model tidak tersedia untuk akun ini atau konfigurasi API tidak didukung.",
        UPSTREAM:
          "Provider belum dapat melayani request. Tidak dicoba ulang otomatis.",
        UNKNOWN:
          "Hasil request belum pasti. Biaya mungkin sudah tercatat; tidak dicoba ulang otomatis.",
      }[kind],
    );
  }
}
export interface Completion {
  text: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  complete: boolean;
  durationMs: number;
}
function tokens(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : 0;
}
export function parseCompletion(
  provider: string,
  body: Record<string, any>,
  durationMs: number,
): Completion {
  if (provider === "openai")
    return {
      text: (Array.isArray(body.output) ? body.output : [])
        .filter((x: any) => x.type === "message")
        .flatMap((x: any) => (Array.isArray(x.content) ? x.content : []))
        .filter((x: any) => x.type === "output_text")
        .map((x: any) => x.text ?? "")
        .join(""),
      inputTokens: tokens(body.usage?.input_tokens),
      outputTokens: tokens(body.usage?.output_tokens),
      cachedTokens: tokens(body.usage?.input_tokens_details?.cached_tokens),
      complete:
        body.status === "completed" &&
        Number.isSafeInteger(body.usage?.input_tokens) &&
        Number.isSafeInteger(body.usage?.output_tokens),
      durationMs,
    };
  const usage = body.usage ?? {};
  return {
    text: (Array.isArray(body.content) ? body.content : [])
      .filter((x: any) => x.type === "text")
      .map((x: any) => x.text ?? "")
      .join(""),
    inputTokens:
      tokens(usage.input_tokens) +
      tokens(usage.cache_read_input_tokens) +
      tokens(usage.cache_creation_input_tokens),
    outputTokens: tokens(usage.output_tokens),
    cachedTokens: tokens(usage.cache_read_input_tokens),
    complete:
      body.stop_reason === "end_turn" &&
      Number.isSafeInteger(usage.input_tokens) &&
      Number.isSafeInteger(usage.output_tokens),
    durationMs,
  };
}
export async function callAi(
  model: AiModel,
  prompt: { instructions: string; user: string },
  transport: typeof fetch = fetch,
): Promise<Completion> {
  if (!providerReady(model.provider)) throw new AiProviderError("CONFIG");
  const openai = model.provider === "openai";
  const endpoint = openai
    ? "https://api.openai.com/v1/responses"
    : "https://api.anthropic.com/v1/messages";
  const key = openai
    ? process.env.OPENAI_API_KEY!
    : process.env.ANTHROPIC_API_KEY!;
  const body = openai
    ? {
        model: model.id,
        instructions: prompt.instructions,
        input: [{ role: "user", content: prompt.user }],
        store: false,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        reasoning: { effort: "low" },
        text: {
          format: {
            type: "json_schema",
            name: "sales_draft",
            strict: true,
            schema: OUTPUT_SCHEMA,
          },
        },
      }
    : {
        model: model.id,
        max_tokens: MAX_OUTPUT_TOKENS,
        system: prompt.instructions,
        messages: [{ role: "user", content: prompt.user }],
        thinking: { type: "adaptive" },
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema: OUTPUT_SCHEMA },
        },
      };
  const started = Date.now();
  let response: Response;
  try {
    response = await transport(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
        ...(!openai ? { "anthropic-version": "2026-10-21" } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40000),
    });
  } catch {
    throw new AiProviderError("UNKNOWN");
  }
  if (!response.ok)
    throw new AiProviderError(
      response.status === 401 || response.status === 403
        ? "AUTH"
        : response.status === 429
          ? "RATE"
          : response.status === 400 || response.status === 404
            ? "MODEL"
            : "UPSTREAM",
    );
  try {
    const json = await response.json();
    return parseCompletion(model.provider, json, Date.now() - started);
  } catch {
    throw new AiProviderError("UNKNOWN");
  }
}
