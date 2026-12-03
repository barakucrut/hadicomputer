import { prisma } from "@/lib/db";
import { isStopMessage } from "./model";
import { validOwner } from "./repository";

/** Routing is resolved by the adapter; intake remains test-only and idempotent. */
export async function recordSalesIncoming(input: {
  profileId: string;
  phone: string;
  waMessageId: string;
  text: string;
  fromMe: boolean;
}) {
  const { profileId, phone, waMessageId, fromMe } = input;
  const profile = await prisma.salesProfile.findUnique({
    where: { id: profileId },
  });
  if (
    !profile?.desiredOnline ||
    !(await validOwner(profile.ownerKey)) ||
    !(await prisma.salesTestContact.findUnique({
      where: { profileId_phone: { profileId, phone } },
    }))
  )
    return;
  const lead = await prisma.salesLead.findUnique({ where: { phone } });
  if (!lead || lead.profileId !== profileId || !lead.isTest) return;
  if (
    await prisma.salesMessage.findUnique({
      where: { profileId_waMessageId: { profileId, waMessageId } },
    })
  )
    return;
  const text = input.text.slice(0, 10000),
    stop = !fromMe && isStopMessage(text);
  try {
    await prisma.$transaction(async (tx) => {
      await tx.salesMessage.create({
        data: {
          profileId,
          leadId: lead.id,
          direction: fromMe ? "OUT" : "IN",
          text,
          status: fromMe ? "SENT" : "READ",
          clientKey: `wa_${waMessageId}`,
          waMessageId,
          sentAt: new Date(),
        },
      });
      await tx.salesLead.update({
        where: { id: lead.id },
        data: {
          updatedAt: new Date(),
          ...(stop ? { optedOut: true, mode: "STOPPED" } : {}),
        },
      });
      if (stop) {
        await tx.salesMessage.updateMany({
          where: { leadId: lead.id, status: "QUEUED" },
          data: { status: "CANCELLED", error: "Penerima meminta berhenti." },
        });
        await tx.salesActivity.create({
          data: {
            leadId: lead.id,
            actor: "Penerima",
            kind: "OPT_OUT",
            text: "Permintaan berhenti diterima. Pengiriman dinonaktifkan.",
          },
        });
      }
    });
  } catch (error) {
    if ((error as { code?: string })?.code !== "P2002") throw error;
  }
}
