import { findAiModel } from "@/lib/sales/ai/models";
import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  canControlProfile,
  connectionFresh,
  inputText,
  objectInput,
  SalesError,
} from "@/lib/sales/model";
import {
  readBody,
  salesFailure,
  scopedProfile,
  PROFILE_SELECT,
} from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const p = await scopedProfile(auth.session, (await context.params).id);
    const canControl = canControlProfile(auth.session, p.ownerKey);
    const worker = await prisma.salesWorkerLease.findUnique({
      where: { id: "sales" },
    });
    return Response.json(
      {
        profile: {
          ...Object.fromEntries(
            Object.keys(PROFILE_SELECT).map((k) => [k, p[k as keyof typeof p]]),
          ),
          canControl,
          qrData:
            canControl &&
            connectionFresh(worker?.heartbeatAt ?? null) &&
            p.qrExpiresAt &&
            p.qrExpiresAt.getTime() > Date.now()
              ? p.qrData
              : null,
          qrExpiresAt: canControl ? p.qrExpiresAt : null,
        },
        workerHeartbeat: worker?.heartbeatAt ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return salesFailure(e);
  }
}
export async function PATCH(request: Request, context: Context) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const p = await scopedProfile(
      auth.session,
      (await context.params).id,
      true,
    );
    const b = objectInput(await readBody(request));
    if (b.aiModel !== undefined && !findAiModel(b.aiModel))
      throw new SalesError("Model AI tidak dikenal.");
    if (b.action === "connect" || b.action === "disconnect") {
      await prisma.$transaction(async (tx) => {
        await tx.salesProfile.update({
          where: { id: p.id },
          data: {
            desiredOnline: b.action === "connect",
            commandVersion: { increment: 1 },
            qrData: null,
            qrExpiresAt: null,
            lastError: null,
            connection: b.action === "connect" ? "REQUESTED" : "DISCONNECTED",
            ...(b.action === "disconnect" ? { connectedPhone: null } : {}),
          },
        });
        if (b.action === "disconnect")
          await tx.salesMessage.updateMany({
            where: { profileId: p.id, status: "QUEUED" },
            data: { status: "CANCELLED", error: "Koneksi dihentikan." },
          });
      });
    } else {
      if (b.paused !== undefined && typeof b.paused !== "boolean")
        throw new SalesError("Status jeda tidak valid.");
      await prisma.$transaction(async (tx) => {
        await tx.salesProfile.update({
          where: { id: p.id },
          data: {
            ...(b.aiModel !== undefined ? { aiModel: String(b.aiModel) } : {}),
            ...(b.displayName !== undefined
              ? {
                  displayName: inputText(
                    b.displayName,
                    "Nama marketing",
                    150,
                    true,
                  ),
                }
              : {}),
            ...(b.tone !== undefined
              ? { tone: inputText(b.tone, "Gaya bahasa", 300, true) }
              : {}),
            ...(b.productGuide !== undefined
              ? {
                  productGuide: inputText(
                    b.productGuide,
                    "Panduan produk",
                    10000,
                  ),
                }
              : {}),
            ...(b.pricingGuide !== undefined
              ? {
                  pricingGuide: inputText(
                    b.pricingGuide,
                    "Panduan harga",
                    10000,
                  ),
                }
              : {}),
            ...(typeof b.paused === "boolean" ? { paused: b.paused } : {}),
          },
        });
        if (b.paused === true)
          await tx.salesMessage.updateMany({
            where: { profileId: p.id, status: "QUEUED" },
            data: {
              status: "CANCELLED",
              error: "Pengiriman dihentikan marketing.",
            },
          });
      });
    }
    return Response.json({ success: true });
  } catch (e) {
    return salesFailure(e);
  }
}
