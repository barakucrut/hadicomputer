import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  inputText,
  objectInput,
  parseLead,
  SalesError,
} from "@/lib/sales/model";
import {
  readBody,
  salesFailure,
  scopedLead,
  scopedProfile,
} from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(_request: Request, context: Context) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const lead = await scopedLead(auth.session, (await context.params).id);
    const activities = await prisma.salesActivity.findMany({
      where: { leadId: lead.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    const { profile, ...safe } = lead;
    return Response.json(
      { lead: safe, activities },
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
    const current = await scopedLead(
      auth.session,
      (await context.params).id,
      true,
    );
    const b = objectInput(await readBody(request));
    if (b.action === "note") {
      await prisma.salesActivity.create({
        data: {
          leadId: current.id,
          actor: auth.session.name,
          kind: "NOTE",
          text: inputText(b.text, "Catatan", 5000, true),
        },
      });
    } else if (b.action === "stop" || b.action === "resume") {
      if (
        b.action === "resume" &&
        (current.optedOut || current.stage === "REJECTED")
      )
        throw new SalesError(
          "Perbarui izin komunikasi dan tahap prospek sebelum melanjutkan.",
        );
      await prisma.$transaction(async (tx) => {
        await tx.salesLead.update({
          where: { id: current.id },
          data: { mode: b.action === "stop" ? "STOPPED" : "MANUAL" },
        });
        if (b.action === "stop")
          await tx.salesMessage.updateMany({
            where: { leadId: current.id, status: "QUEUED" },
            data: { status: "CANCELLED", error: "Percakapan dihentikan." },
          });
        await tx.salesActivity.create({
          data: {
            leadId: current.id,
            actor: auth.session.name,
            kind: "MODE",
            text:
              b.action === "stop"
                ? "Percakapan dihentikan."
                : "Percakapan manual dilanjutkan.",
          },
        });
      });
    } else {
      const data = parseLead({
        ...current,
        followUpAt: current.followUpAt?.toISOString() ?? null,
        ...b,
      });
      if (
        data.phone !== current.phone &&
        (await prisma.salesMessage.count({ where: { leadId: current.id } }))
      )
        throw new SalesError(
          "Nomor tidak dapat diubah setelah percakapan tercatat. Buat prospek terpisah untuk nomor baru.",
        );
      const targetId =
        typeof b.profileId === "string" ? b.profileId : current.profileId;
      if (targetId !== current.profileId) {
        if (auth.session.role !== "SUPERADMIN")
          throw new SalesError(
            "Hanya Superadmin dapat memindahkan penanggung jawab.",
            403,
          );
        await scopedProfile(auth.session, targetId, true);
      }
      const reason = inputText(b.reason, "Alasan perubahan izin", 500);
      if (current.optedOut && !data.optedOut && !reason)
        throw new SalesError(
          "Catat dasar izin komunikasi yang baru sebelum mengaktifkan kembali.",
        );
      await prisma.$transaction(
        async (tx) => {
          if (
            targetId !== current.profileId &&
            (await tx.salesMessage.count({
              where: { leadId: current.id, status: "SENDING" },
            }))
          )
            throw new SalesError(
              "Tunggu pengiriman yang sedang berlangsung sebelum memindahkan prospek.",
              409,
            );
          await tx.salesLead.update({
            where: { id: current.id },
            data: {
              ...data,
              profileId: targetId,
              ...(data.optedOut || data.stage === "REJECTED"
                ? { mode: "STOPPED" }
                : {}),
            },
          });
          await tx.salesMessage.updateMany({
            where: { leadId: current.id, status: "QUEUED" },
            data: {
              status: "CANCELLED",
              error: "Prospek diperbarui. Tinjau ulang pesan sebelum mengirim.",
            },
          });
          await tx.salesActivity.create({
            data: {
              leadId: current.id,
              actor: auth.session.name,
              kind: "UPDATED",
              text: `Data diperbarui. Tahap: ${current.stage} → ${data.stage}.${targetId !== current.profileId ? " Penanggung jawab dipindahkan." : ""}${reason ? ` Izin: ${reason}` : ""}`,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    }
    return Response.json({ success: true });
  } catch (e) {
    return salesFailure(e);
  }
}
