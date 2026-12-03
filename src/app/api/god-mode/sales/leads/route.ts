import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import { inputText, objectInput, parseLead } from "@/lib/sales/model";
import {
  leadScope,
  readBody,
  salesFailure,
  scopedProfile,
} from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    const url = new URL(request.url),
      search = (url.searchParams.get("q") ?? "").trim().slice(0, 150),
      stage = url.searchParams.get("stage");
    const page = Math.max(
      1,
      Math.min(100000, Number(url.searchParams.get("page")) || 1),
    );
    const where = {
      ...leadScope(auth.session),
      ...(stage ? { stage } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { phone: { contains: search } },
              { city: { contains: search } },
            ],
          }
        : {}),
    };
    const [leads, total] = await prisma.$transaction([
      prisma.salesLead.findMany({
        where,
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        skip: (Math.floor(page) - 1) * 20,
        take: 20,
        include: {
          profile: { select: { id: true, displayName: true, ownerKey: true } },
        },
      }),
      prisma.salesLead.count({ where }),
    ]);
    return Response.json(
      { leads, total, page: Math.floor(page) },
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
    const data = parseLead(b);
    const lead = await prisma.salesLead.create({
      data: {
        ...data,
        mode: data.optedOut || data.stage === "REJECTED" ? "STOPPED" : "MANUAL",
        profileId: profile.id,
        activities: {
          create: {
            actor: auth.session.name,
            kind: "CREATED",
            text: "Prospek dibuat.",
          },
        },
      },
    });
    return Response.json({ lead }, { status: 201 });
  } catch (e) {
    return salesFailure(e);
  }
}
