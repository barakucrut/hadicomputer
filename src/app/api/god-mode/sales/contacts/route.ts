import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import { inputText, objectInput, salesPhone } from "@/lib/sales/model";
import { readBody, salesFailure, scopedProfile } from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const profile = await scopedProfile(
      auth.session,
      new URL(request.url).searchParams.get("profileId") ?? "",
    );
    const contacts = await prisma.salesTestContact.findMany({
      where: { profileId: profile.id },
      orderBy: { createdAt: "desc" },
    });
    return Response.json(
      { contacts },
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
    const profile = await scopedProfile(
      auth.session,
      inputText(b.profileId, "Marketing", 191, true),
      true,
    );
    const contact = await prisma.salesTestContact.create({
      data: {
        profileId: profile.id,
        phone: salesPhone(b.phone),
        name: inputText(b.name, "Nama penguji", 150, true),
        scenario: inputText(b.scenario, "Skenario penguji", 5000) || null,
      },
    });
    return Response.json({ contact }, { status: 201 });
  } catch (e) {
    return salesFailure(e);
  }
}
export async function DELETE(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const b = objectInput(await readBody(request));
    const profile = await scopedProfile(
      auth.session,
      inputText(b.profileId, "Marketing", 191, true),
      true,
    );
    const phone = salesPhone(b.phone);
    await prisma.$transaction(async (tx) => {
      await tx.salesTestContact.deleteMany({
        where: { profileId: profile.id, phone },
      });
      await tx.salesMessage.updateMany({
        where: { profileId: profile.id, status: "QUEUED", lead: { phone } },
        data: {
          status: "CANCELLED",
          error: "Nomor dikeluarkan dari daftar pengujian.",
        },
      });
    });
    return Response.json({ success: true });
  } catch (e) {
    return salesFailure(e);
  }
}
