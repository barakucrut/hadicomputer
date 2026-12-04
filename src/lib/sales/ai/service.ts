import { createHash } from "node:crypto";
import type { PlatformSession } from "@/lib/god-auth";
import { prisma } from "@/lib/db";
import { SalesError, inputText, objectInput } from "../model";
import { scopedLead, scopedProfile, validOwner } from "../repository";
import {
  AI_MODELS,
  estimateMicroUsd,
  findAiModel,
  MAX_OUTPUT_TOKENS,
  parseDraft,
  PRICING_DATE,
  type AiRunView,
} from "./models";
import { AI_SCENARIOS, buildAiPrompt } from "./scenarios";
import {
  AiProviderError,
  callAi,
  providerReady,
  type Completion,
} from "./providers";

export const AI_RUN_SELECT = {
  id: true,
  profileId: true,
  leadId: true,
  clientKey: true,
  mode: true,
  scenarioId: true,
  model: true,
  provider: true,
  status: true,
  contextHash: true,
  output: true,
  inputTokens: true,
  outputTokens: true,
  cachedTokens: true,
  reservedMicroUsd: true,
  estimatedMicroUsd: true,
  durationMs: true,
  error: true,
  ratings: true,
  reviewNote: true,
  reviewedBy: true,
  createdAt: true,
} as const;
const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function aiLimits() {
  const value = (name: string, fallback: number, max: number) => {
    const n = Number(process.env[name]);
    return Number.isFinite(n) && n > 0 ? Math.min(n, max) : fallback;
  };
  return {
    profileDailyMicroUsd: Math.floor(
      value("SALES_AI_PROFILE_DAILY_USD", 0.25, 20) * 1e6,
    ),
    globalDailyMicroUsd: Math.floor(
      value("SALES_AI_GLOBAL_DAILY_USD", 2, 100) * 1e6,
    ),
  };
}
export async function liveDraftContext(
  session: PlatformSession,
  leadId: string,
) {
  const lead = await scopedLead(session, leadId, true);
  if (
    !lead.isTest ||
    !lead.profile.testOnly ||
    lead.optedOut ||
    lead.mode === "STOPPED" ||
    lead.stage === "REJECTED" ||
    lead.profile.paused
  )
    throw new SalesError(
      "Draf hanya untuk prospek uji aktif yang tidak meminta berhenti.",
      409,
    );
  if (
    !(await validOwner(lead.profile.ownerKey)) ||
    !(await prisma.salesTestContact.findUnique({
      where: {
        profileId_phone: { profileId: lead.profileId, phone: lead.phone },
      },
    }))
  )
    throw new SalesError(
      "Prospek harus terdaftar sebagai nomor penguji aktif.",
      409,
    );
  const rows = await prisma.salesMessage.findMany({
    where: {
      leadId: lead.id,
      OR: [
        { direction: "IN" },
        { direction: "OUT", status: { in: ["SENT", "DELIVERED", "READ"] } },
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 16,
    select: { direction: true, text: true, id: true },
  });
  if (!rows.length || rows[0].direction !== "IN")
    throw new SalesError(
      "Tunggu pesan calon klien sebelum meminta saran balasan.",
      409,
    );
  const prompt = buildAiPrompt({
    ...lead.profile,
    needs: lead.needs,
    objection: lead.objection,
    messages: rows
      .reverse()
      .map((row) => ({
        role: row.direction === "IN" ? "user" : "assistant",
        text: row.text,
      })),
  });
  return {
    lead,
    prompt,
    contextHash: hash(JSON.stringify({ prompt, ids: rows.map((r) => r.id) })),
  };
}
export async function generateAiRun(
  session: PlatformSession,
  value: unknown,
  call: typeof callAi = callAi,
) {
  const b = objectInput(value);
  const profile = await scopedProfile(
    session,
    inputText(b.profileId, "Marketing", 191, true),
    true,
  );
  if (!(await validOwner(profile.ownerKey)))
    throw new SalesError("Akun marketing tidak aktif.", 409);
  const model = findAiModel(b.model);
  if (!model) throw new SalesError("Model AI tidak dikenal.");
  const clientKey = inputText(b.clientKey, "ID permintaan", 100, true);
  if (!/^[a-zA-Z0-9_-]{16,100}$/.test(clientKey))
    throw new SalesError("ID permintaan tidak valid.");
  const mode = b.mode === "DRAFT" ? "DRAFT" : b.mode === "LAB" ? "LAB" : null;
  if (!mode) throw new SalesError("Mode AI tidak valid.");
  const leadId =
    mode === "DRAFT" ? inputText(b.leadId, "Prospek", 191, true) : null;
  const scenario =
    mode === "LAB" ? AI_SCENARIOS.find((s) => s.id === b.scenarioId) : null;
  if (mode === "LAB" && !scenario)
    throw new SalesError("Skenario tidak dikenal.");
  // Check ownership before returning idempotent results (including after reassignment).
  if (leadId) {
    const lead = await scopedLead(session, leadId, true);
    if (lead.profileId !== profile.id)
      throw new SalesError("Profil tidak sesuai prospek.", 404);
  }
  const previous = await prisma.salesAiRun.findUnique({
    where: { profileId_clientKey: { profileId: profile.id, clientKey } },
    select: AI_RUN_SELECT,
  });
  if (previous) {
    if (
      previous.model !== model.id ||
      previous.mode !== mode ||
      previous.leadId !== leadId ||
      previous.scenarioId !== (scenario?.id ?? null)
    )
      throw new SalesError("ID sudah dipakai untuk permintaan lain.", 409);
    return previous;
  }
  if (!providerReady(model.provider))
    throw new SalesError(
      `API key ${model.provider === "openai" ? "OpenAI" : "Claude"} belum diatur di server.`,
      409,
    );
  let prompt: { instructions: string; user: string }, contextHash: string;
  if (leadId) {
    const live = await liveDraftContext(session, leadId);
    prompt = live.prompt;
    contextHash = live.contextHash;
  } else {
    // All candidates use identical verified profile context and visible transcript, no examiner scenario annotations.
    prompt = buildAiPrompt({
      ...profile,
      needs: null,
      objection: null,
      messages: scenario!.messages.map((m) => ({ ...m })),
    });
    contextHash = hash(JSON.stringify(prompt));
  }
  const reserved = estimateMicroUsd(
    model,
    Buffer.byteLength(prompt.instructions + prompt.user, "utf8") + 4000,
    MAX_OUTPUT_TOKENS,
  );
  const limits = aiLimits(),
    since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const run = await prisma.$transaction(
    async (tx) => {
      const daily = await tx.salesAiRun.findMany({
        where: { createdAt: { gte: since } },
        select: {
          profileId: true,
          reservedMicroUsd: true,
          estimatedMicroUsd: true,
          status: true,
        },
      });
      const spent = (rows: typeof daily) =>
        rows.reduce(
          (sum, r) =>
            sum +
            Math.max(
              r.estimatedMicroUsd ?? 0,
              r.status === "SUCCEEDED" ? 0 : r.reservedMicroUsd,
            ),
          0,
        );
      if (
        spent(daily) + reserved > limits.globalDailyMicroUsd ||
        spent(daily.filter((r) => r.profileId === profile.id)) + reserved >
          limits.profileDailyMicroUsd
      )
        throw new SalesError(
          "Batas biaya AI harian tercapai. Coba lagi setelah reset UTC atau minta Superadmin meninjau batas server.",
          429,
        );
      // Stale reservations stay charged; no automatic retry after an interrupted provider call.
      const running = await tx.salesAiRun.count({
        where: {
          status: "RUNNING",
          createdAt: { gt: new Date(Date.now() - 120000) },
        },
      });
      if (
        running >= 4 ||
        (await tx.salesAiRun.count({
          where: {
            profileId: profile.id,
            status: "RUNNING",
            createdAt: { gt: new Date(Date.now() - 120000) },
          },
        }))
      )
        throw new SalesError(
          "Masih ada permintaan AI berlangsung. Tunggu sebelum membandingkan model berikutnya.",
          409,
        );
      return tx.salesAiRun.create({
        data: {
          profileId: profile.id,
          leadId,
          clientKey,
          mode,
          scenarioId: scenario?.id ?? null,
          model: model.id,
          provider: model.provider,
          contextHash,
          reservedMicroUsd: reserved,
          pricingSnapshot: {
            input: model.input,
            output: model.output,
            date: PRICING_DATE,
            source: model.source,
            cacheDiscount: false,
          },
        },
        select: AI_RUN_SELECT,
      });
    },
    { isolationLevel: "Serializable" },
  );
  let completion: Completion | undefined;
  try {
    completion = await call(model, prompt);
    if (!completion.complete)
      throw new Error(
        "Respons mencapai batas token atau tidak selesai. Tinjau konfigurasi sebelum mencoba lagi.",
      );
    const output = parseDraft(JSON.parse(completion.text));
    return await prisma.salesAiRun.update({
      where: { id: run.id },
      data: {
        status: "SUCCEEDED",
        output: JSON.parse(JSON.stringify(output)),
        inputTokens: completion.inputTokens,
        outputTokens: completion.outputTokens,
        cachedTokens: completion.cachedTokens,
        estimatedMicroUsd: estimateMicroUsd(
          model,
          completion.inputTokens,
          completion.outputTokens,
        ),
        durationMs: completion.durationMs,
      },
      select: AI_RUN_SELECT,
    });
  } catch (error) {
    const unknown =
      error instanceof AiProviderError && error.kind === "UNKNOWN";
    return prisma.salesAiRun.update({
      where: { id: run.id },
      data: {
        status: unknown ? "UNKNOWN" : "FAILED",
        error:
          error instanceof AiProviderError
            ? error.message
            : completion
              ? "Provider merespons tetapi draf tidak lengkap atau tidak valid. Tinjau sebelum mencoba lagi."
              : "Permintaan AI gagal. Tidak dicoba ulang otomatis.",
        ...(completion
          ? {
              inputTokens: completion.inputTokens,
              outputTokens: completion.outputTokens,
              cachedTokens: completion.cachedTokens,
              estimatedMicroUsd: estimateMicroUsd(
                model,
                completion.inputTokens,
                completion.outputTokens,
              ),
              durationMs: completion.durationMs,
            }
          : {}),
      },
      select: AI_RUN_SELECT,
    });
  }
}
export function viewRun(run: Record<string, any>): AiRunView {
  return {
    ...run,
    status:
      run.status === "RUNNING" &&
      Date.now() - new Date(run.createdAt).getTime() > 120000
        ? "UNKNOWN"
        : run.status,
    createdAt: new Date(run.createdAt).toISOString(),
  } as AiRunView;
}
