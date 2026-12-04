import { prisma } from "@/lib/db";
import type { PlatformSession } from "@/lib/god-auth";
import {
  canControlProfile,
  canViewProfile,
  ENV_OWNER,
  ownerKey,
  SalesError,
  visibleOwnerKeys,
} from "./model";

export const PROFILE_SELECT = {
  id: true,
  ownerKey: true,
  displayName: true,
  tone: true,
  aiModel: true,
  productGuide: true,
  pricingGuide: true,
  paused: true,
  testOnly: true,
  desiredOnline: true,
  connection: true,
  connectedPhone: true,
  heartbeatAt: true,
  lastError: true,
  updatedAt: true,
} as const;
export const MESSAGE_SELECT = {
  id: true,
  leadId: true,
  profileId: true,
  direction: true,
  text: true,
  status: true,
  clientKey: true,
  error: true,
  sentAt: true,
  createdAt: true,
  updatedAt: true,
} as const;
export function profileScope(session: PlatformSession) {
  const keys = visibleOwnerKeys(session);
  return keys === null ? {} : { ownerKey: { in: keys } };
}
export function leadScope(session: PlatformSession) {
  return { profile: profileScope(session) };
}
export async function scopedProfile(
  session: PlatformSession,
  id: string,
  control = false,
) {
  const profile = await prisma.salesProfile.findUnique({ where: { id } });
  if (
    !profile ||
    !canViewProfile(session, profile.ownerKey) ||
    (control && !canControlProfile(session, profile.ownerKey))
  )
    throw new SalesError("Profil marketing tidak ditemukan.", 404);
  return profile;
}
export async function scopedLead(
  session: PlatformSession,
  id: string,
  control = false,
) {
  const lead = await prisma.salesLead.findFirst({
    where: { id, ...leadScope(session) },
    include: { profile: true },
  });
  if (!lead || (control && !canControlProfile(session, lead.profile.ownerKey)))
    throw new SalesError("Prospek tidak ditemukan.", 404);
  return lead;
}
export async function validOwner(key: string) {
  if (key === ENV_OWNER) return true;
  return !!(await prisma.platformUser.findFirst({
    where: { id: key, isActive: true },
    select: { id: true },
  }));
}
export async function ensureOwnProfile(session: PlatformSession) {
  return prisma.salesProfile.upsert({
    where: { ownerKey: ownerKey(session) },
    create: { ownerKey: ownerKey(session), displayName: session.name },
    update: {},
    select: PROFILE_SELECT,
  });
}
export async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > 40_000)
    throw new SalesError("Data terlalu besar.", 413);
  const raw = await request.text();
  if (raw.length > 40_000) throw new SalesError("Data terlalu besar.", 413);
  try {
    return JSON.parse(raw);
  } catch {
    throw new SalesError("Format data tidak valid.");
  }
}
export function salesFailure(error: unknown) {
  if (error instanceof SalesError)
    return Response.json({ error: error.message }, { status: error.status });
  if ((error as { code?: string })?.code === "P2002")
    return Response.json(
      { error: "Data sudah terdaftar. Periksa nomor atau muat ulang daftar." },
      { status: 409 },
    );
  console.error("[sales] Operasi gagal", error);
  return Response.json(
    { error: "Operasi Sales gagal. Coba lagi." },
    { status: 500 },
  );
}
