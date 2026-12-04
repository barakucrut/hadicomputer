import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  readBody,
  salesFailure,
  scopedProfile,
  scopedLead,
} from "@/lib/sales/repository";
import { AI_MODELS, recommendModel } from "@/lib/sales/ai/models";
import { providerReady } from "@/lib/sales/ai/providers";
import { AI_SCENARIOS } from "@/lib/sales/ai/scenarios";
import {
  AI_RUN_SELECT,
  aiLimits,
  generateAiRun,
  viewRun,
} from "@/lib/sales/ai/service";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function GET(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const url = new URL(request.url);
    const profile = await scopedProfile(
      auth.session,
      url.searchParams.get("profileId") ?? "",
    );
    const leadId = url.searchParams.get("leadId");
    if (leadId) await scopedLead(auth.session, leadId);
    const runs = await prisma.salesAiRun.findMany({
      where: {
        profileId: profile.id,
        ...(leadId ? { leadId } : {}),
        OR: [{ leadId: null }, { lead: { profileId: profile.id } }],
      },
      select: AI_RUN_SELECT,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    const daily = await prisma.salesAiRun.findMany({
      where: { profileId: profile.id, createdAt: { gte: day } },
      select: { status: true, reservedMicroUsd: true, estimatedMicroUsd: true },
    });
    const used = daily.reduce(
      (sum, r) =>
        sum +
        Math.max(
          r.estimatedMicroUsd ?? 0,
          r.status === "SUCCEEDED" ? 0 : r.reservedMicroUsd,
        ),
      0,
    );
    const totals = leadId
      ? await prisma.salesAiRun.groupBy({
          by: ["model"],
          where: { profileId: profile.id, leadId },
          _sum: { estimatedMicroUsd: true },
          _count: { _all: true, estimatedMicroUsd: true },
        })
      : [];
    const views = runs.map(viewRun);
    return Response.json(
      {
        conversationTotals: totals.map((t) => ({
          model: t.model,
          estimatedMicroUsd: t._sum.estimatedMicroUsd ?? 0,
          measured: t._count.estimatedMicroUsd,
          total: t._count._all,
        })),
        models: AI_MODELS.map((m) => ({
          ...m,
          configured: providerReady(m.provider),
        })),
        scenarios: AI_SCENARIOS,
        runs: views,
        usedMicroUsd: used,
        limits: aiLimits(),
        recommendation: recommendModel(views),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return salesFailure(e);
  }
}
export async function POST(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const run = await generateAiRun(auth.session, await readBody(request));
    return Response.json(
      { run: viewRun(run) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return salesFailure(e);
  }
}
