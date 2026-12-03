import type { PlatformSession } from "../god-auth";

export const ENV_OWNER = "__platform_env__";
export const STAGES = {
  PROSPECT: "Prospek",
  CONTACTED: "Dihubungi",
  QUALIFIED: "Tertarik",
  DEMO: "Demo",
  NEGOTIATION: "Negosiasi",
  WON: "Closing",
  REJECTED: "Ditolak",
} as const;
export type SalesStage = keyof typeof STAGES;
export const MESSAGE_LABELS: Record<string, string> = {
  QUEUED: "Antre",
  SENDING: "Mengirim",
  SENT: "Terkirim ke WhatsApp",
  DELIVERED: "Diterima",
  READ: "Dibaca",
  FAILED: "Gagal",
  UNKNOWN: "Belum pasti — cek WhatsApp",
  CANCELLED: "Dibatalkan",
};
export class SalesError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ownerKey(session: Pick<PlatformSession, "userId">) {
  return session.userId ?? ENV_OWNER;
}
export function visibleOwnerKeys(session: PlatformSession): string[] | null {
  if (session.role === "SUPERADMIN") return null;
  return [
    session.userId ?? "__none__",
    ...(session.role === "CMO" ? session.teamIds : []),
  ];
}
export function canControlProfile(session: PlatformSession, key: string) {
  return (
    session.role === "SUPERADMIN" ||
    (session.userId !== null && session.userId === key)
  );
}
export function canViewProfile(session: PlatformSession, key: string) {
  const keys = visibleOwnerKeys(session);
  return keys === null || keys.includes(key);
}
export function objectInput(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new SalesError("Data tidak valid.");
  return value as Record<string, unknown>;
}
export function inputText(
  value: unknown,
  label: string,
  max: number,
  required = false,
): string {
  if (typeof value !== "string") {
    if (required) throw new SalesError(`${label} wajib diisi.`);
    return "";
  }
  const text = value.trim();
  if (
    text.length > max ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)
  )
    throw new SalesError(
      `${label} tidak valid atau terlalu panjang (maksimal ${max} karakter).`,
    );
  if (required && !text) throw new SalesError(`${label} wajib diisi.`);
  return text;
}
export function salesPhone(value: unknown): string {
  if (typeof value !== "string" || !/^[+\d\s().-]+$/.test(value))
    throw new SalesError("Nomor telepon tidak valid.");
  let phone = value.replace(/\D/g, "");
  if (phone.startsWith("0")) phone = `62${phone.slice(1)}`;
  if (!/^[1-9]\d{8,14}$/.test(phone))
    throw new SalesError(
      "Gunakan nomor 9–15 digit dengan kode negara, misalnya 62812….",
    );
  return phone;
}
export function parseLead(value: unknown) {
  const b = objectInput(value);
  const stage = b.stage ?? "PROSPECT";
  if (
    typeof stage !== "string" ||
    !(stage in STAGES) ||
    !Object.hasOwn(STAGES, stage)
  )
    throw new SalesError("Tahap sales tidak dikenal.");
  if (b.isTest !== undefined && typeof b.isTest !== "boolean")
    throw new SalesError("Status pengujian tidak valid.");
  if (b.optedOut !== undefined && typeof b.optedOut !== "boolean")
    throw new SalesError("Status berhenti tidak valid.");
  const followUpAt = b.followUpAt
    ? new Date(inputText(b.followUpAt, "Waktu follow-up", 40, true))
    : null;
  if (followUpAt && !Number.isFinite(followUpAt.getTime()))
    throw new SalesError("Waktu follow-up tidak valid.");
  return {
    name: inputText(b.name, "Nama toko/prospek", 150, true),
    phone: salesPhone(b.phone),
    city: inputText(b.city, "Kota", 100, true),
    source: inputText(b.source, "Sumber prospek", 300, true),
    stage,
    isTest: b.isTest !== false,
    optedOut: b.optedOut === true,
    needs: inputText(b.needs, "Kebutuhan", 5000) || null,
    objection: inputText(b.objection, "Keberatan", 5000) || null,
    nextAction: inputText(b.nextAction, "Tindakan berikutnya", 500) || null,
    followUpAt,
  };
}
export function outboundBlock(input: {
  paused: boolean;
  testOnly: boolean;
  isTest: boolean;
  allowlisted: boolean;
  optedOut: boolean;
  mode: string;
  stage: string;
  connected: boolean;
}): string | null {
  if (input.paused) return "Pengiriman marketing ini sedang dihentikan.";
  if (!input.testOnly) return "Fase ini hanya mendukung mode testing.";
  if (!input.isTest || !input.allowlisted)
    return "Pengiriman hanya untuk prospek uji dengan nomor dalam daftar pengujian.";
  if (input.optedOut || input.mode === "STOPPED" || input.stage === "REJECTED")
    return "Percakapan dihentikan atau prospek menolak komunikasi.";
  if (!input.connected) return "WhatsApp atau worker belum terhubung.";
  return null;
}
export function isStopMessage(text: string) {
  return /^(stop|berhenti|unsubscribe|jangan (?:hubungi|chat|kirim)(?: lagi)?|tidak berminat)[.!\s]*$/i.test(
    text.trim(),
  );
}
export function connectionFresh(
  heartbeatAt: Date | string | null,
  now = Date.now(),
) {
  return !!heartbeatAt && now - new Date(heartbeatAt).getTime() < 30_000;
}
export function messageProgress(current: string, next: "DELIVERED" | "READ") {
  if (current === "READ") return "READ";
  return next;
}
