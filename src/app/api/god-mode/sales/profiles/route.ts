import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { prisma } from "@/lib/db";
import {
  canControlProfile,
  ENV_OWNER,
  inputText,
  objectInput,
  ownerKey,
  SalesError,
  visibleOwnerKeys,
} from "@/lib/sales/model";
import {
  ensureOwnProfile,
  PROFILE_SELECT,
  profileScope,
  readBody,
  salesFailure,
  validOwner,
} from "@/lib/sales/repository";
export const dynamic = "force-dynamic";
export async function GET() {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) return auth.response;
  try {
    await ensureOwnProfile(auth.session);
    const keys = visibleOwnerKeys(auth.session);
    const [profiles, users, worker] = await Promise.all([
      prisma.salesProfile.findMany({
        where: profileScope(auth.session),
        select: PROFILE_SELECT,
        orderBy: { displayName: "asc" },
      }),
      prisma.platformUser.findMany({
        where: {
          isActive: true,
          ...(keys === null ? {} : { id: { in: keys } }),
        },
        select: { id: true, name: true, role: true },
      }),
      prisma.salesWorkerLease.findUnique({
        where: { id: "sales" },
        select: { heartbeatAt: true },
      }),
    ]);
    return Response.json(
      {
        profiles: profiles.map((p) => ({
          ...p,
          canControl: canControlProfile(auth.session, p.ownerKey),
        })),
        owners: [
          ...users,
          ...(auth.session.role === "SUPERADMIN"
            ? [{ id: ENV_OWNER, name: "Superadmin (env)", role: "SUPERADMIN" }]
            : []),
        ],
        self: ownerKey(auth.session),
        role: auth.session.role,
        workerHeartbeat: worker?.heartbeatAt ?? null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return salesFailure(e);
  }
}
export async function POST(request: Request) {
  const auth = await authorizePlatform(["SUPERADMIN"]);
  if (!auth.ok) return auth.response;
  try {
    const b = objectInput(await readBody(request));
    const key = inputText(b.ownerKey, "Pemilik", 191, true);
    if (!(await validOwner(key)))
      throw new SalesError("Akun marketing tidak aktif atau tidak ditemukan.");
    const profile = await prisma.salesProfile.create({
      data: {
        ownerKey: key,
        displayName: inputText(b.displayName, "Nama marketing", 150, true),
      },
      select: PROFILE_SELECT,
    });
    return Response.json({ profile }, { status: 201 });
  } catch (e) {
    return salesFailure(e);
  }
}
