import { proto } from "@whiskeysockets/baileys";
import { prisma } from "../../src/lib/db";
import {
  connectionFresh,
  outboundBlock,
  SalesError,
} from "../../src/lib/sales/model";
import { validOwner } from "../../src/lib/sales/repository";
import type { SalesEngine } from "./engine.mjs";

/** One dispatcher per DB lease, atomic claim, no automatic replay of ambiguous sends. */
export async function dispatchOne(engine: SalesEngine, token: string) {
  const candidate = await prisma.salesMessage.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
  });
  if (!candidate) return;
  const claimed = await prisma.salesMessage.updateMany({
    where: { id: candidate.id, status: "QUEUED" },
    data: { status: "SENDING" },
  });
  if (!claimed.count) return;
  let handedToWhatsApp = false;
  try {
    const load = async () => {
      const row = await prisma.salesMessage.findUniqueOrThrow({
        where: { id: candidate.id },
        include: { profile: true, lead: true },
      });
      const [contact, lease, active] = await Promise.all([
        prisma.salesTestContact.findUnique({
          where: {
            profileId_phone: {
              profileId: row.profileId,
              phone: row.lead.phone,
            },
          },
        }),
        prisma.salesWorkerLease.findUnique({ where: { id: "sales" } }),
        validOwner(row.profile.ownerKey),
      ]);
      if (
        !lease ||
        lease.token !== token ||
        !connectionFresh(lease.heartbeatAt) ||
        !active
      )
        throw new SalesError("Worker atau pemilik sesi tidak aktif.");
      if (row.lead.profileId !== row.profileId || row.status !== "SENDING")
        throw new SalesError("Penanggung jawab atau status pesan berubah.");
      if (Date.now() - row.createdAt.getTime() > 120000)
        throw new SalesError(
          "Pesan antre lebih dari 2 menit. Tinjau sebelum mengirim ulang.",
        );
      const block = outboundBlock({
        ...row.profile,
        ...row.lead,
        allowlisted: !!contact,
        connected:
          row.profile.desiredOnline &&
          row.profile.connection === "CONNECTED" &&
          engine.connected(row.profileId),
      });
      if (block) throw new SalesError(block);
      return row;
    };
    const row = await load();
    const jid = await engine.resolve(row.profileId, row.lead.phone);
    if (!jid)
      throw new SalesError("Nomor tidak terdaftar atau koneksi terputus.");
    // Check pause, assignment, opt-out, allowlist and lease again after network lookup.
    await load();
    const messageId = engine.messageId(row.profileId);
    await prisma.salesMessage.update({
      where: { id: row.id },
      data: { waMessageId: messageId },
    });
    handedToWhatsApp = true;
    const sent = await engine.send(row.profileId, jid, row.text, messageId);
    await prisma.$transaction(async (tx) => {
      await tx.salesMessage.update({
        where: { id: row.id },
        data: {
          sentAt: new Date(),
          retryPayload: sent?.message
            ? Buffer.from(proto.Message.encode(sent.message).finish()).toString(
                "base64",
              )
            : null,
        },
      });
      await tx.salesMessage.updateMany({
        where: { id: row.id, status: "SENDING" },
        data: { status: "SENT" },
      });
      await tx.salesLead.update({
        where: { id: row.leadId },
        data: { updatedAt: new Date() },
      });
    });
  } catch (error) {
    // A socket timeout can happen after WhatsApp accepted the message: don't resend automatically.
    await prisma.salesMessage.updateMany({
      where: { id: candidate.id, status: "SENDING" },
      data: {
        status: handedToWhatsApp ? "UNKNOWN" : "FAILED",
        error: handedToWhatsApp
          ? "Hasil pengiriman belum pasti. Periksa WhatsApp sebelum mengirim pesan baru."
          : error instanceof SalesError
            ? error.message
            : "Pengiriman dibatalkan sebelum diteruskan ke WhatsApp.",
      },
    });
  }
}
