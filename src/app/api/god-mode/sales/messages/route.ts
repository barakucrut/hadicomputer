import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  connectionFresh,
  inputText,
  objectInput,
  outboundBlock,
  SalesError,
} from "@/lib/sales/model";
import {
  MESSAGE_SELECT,
  readBody,
  salesFailure,
  scopedLead,
} from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const url = new URL(request.url);
    const lead = await scopedLead(
      auth.session,
      url.searchParams.get("leadId") ?? "",
    );
    const cursor = url.searchParams.get("before");
    if (
      cursor &&
      !(await prisma.salesMessage.findFirst({
        where: { id: cursor, leadId: lead.id },
      }))
    )
      throw new SalesError("Posisi pesan tidak valid.");
    const messages = await prisma.salesMessage.findMany({
      where: { leadId: lead.id },
      select: MESSAGE_SELECT,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 101,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = messages.length > 100;
    const page = messages.slice(0, 100);
    return Response.json(
      { messages: page.reverse(), before: hasMore ? page[0]?.id : null },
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
    const b = objectInput(await readBody(request));
    const lead = await scopedLead(
      auth.session,
      inputText(b.leadId, "Prospek", 191, true),
      true,
    );
    const text = inputText(b.text, "Pesan", 5000, true);
    const clientKey = inputText(b.clientKey, "ID pesan", 100, true);
    if (!/^[a-zA-Z0-9_-]{16,100}$/.test(clientKey))
      throw new SalesError("ID pesan tidak valid.");
    const existing = await prisma.salesMessage.findUnique({
      where: { profileId_clientKey: { profileId: lead.profileId, clientKey } },
      select: MESSAGE_SELECT,
    });
    if (existing) {
      if (existing.leadId !== lead.id || existing.text !== text)
        throw new SalesError("ID pesan telah dipakai untuk pesan lain.", 409);
      return Response.json({ message: existing });
    }
    const message = await prisma.$transaction(
      async (tx) => {
        const current = await tx.salesLead.findUniqueOrThrow({
          where: { id: lead.id },
          include: { profile: true },
        });
        if (current.profileId !== lead.profileId)
          throw new SalesError(
            "Penanggung jawab berubah. Muat ulang percakapan.",
            409,
          );
        const [contact, worker] = await Promise.all([
          tx.salesTestContact.findUnique({
            where: {
              profileId_phone: {
                profileId: current.profileId,
                phone: current.phone,
              },
            },
          }),
          tx.salesWorkerLease.findUnique({ where: { id: "sales" } }),
        ]);
        const block = outboundBlock({
          ...current.profile,
          ...current,
          allowlisted: !!contact,
          connected:
            current.profile.desiredOnline &&
            current.profile.connection === "CONNECTED" &&
            connectionFresh(worker?.heartbeatAt ?? null) &&
            connectionFresh(current.profile.heartbeatAt),
        });
        if (block) throw new SalesError(block, 409);
        if (
          (await tx.salesMessage.count({
            where: {
              profileId: current.profileId,
              status: { in: ["QUEUED", "SENDING"] },
            },
          })) >= 20
        )
          throw new SalesError(
            "Antrean penuh. Tunggu pengiriman selesai.",
            409,
          );
        const queued = await tx.salesMessage.create({
          data: {
            leadId: lead.id,
            profileId: current.profileId,
            direction: "OUT",
            text,
            clientKey,
          },
          select: MESSAGE_SELECT,
        });
        await tx.salesActivity.create({
          data: {
            leadId: lead.id,
            actor: auth.session.name,
            kind: "OUTBOUND",
            text: "Pesan manual ditambahkan ke antrean pengujian.",
          },
        });
        return queued;
      },
      { isolationLevel: "Serializable" },
    );
    return Response.json({ message }, { status: 201 });
  } catch (e) {
    return salesFailure(e);
  }
}
