export interface SalesProfileView {
  id: string;
  ownerKey: string;
  displayName: string;
  tone: string;
  aiModel: string;
  productGuide: string | null;
  pricingGuide: string | null;
  paused: boolean;
  testOnly: boolean;
  desiredOnline: boolean;
  connection: string;
  connectedPhone: string | null;
  heartbeatAt: string | null;
  lastError: string | null;
  updatedAt: string;
  canControl: boolean;
  qrData?: string | null;
}
export interface LeadView {
  id: string;
  profileId: string;
  name: string;
  phone: string;
  city: string;
  source: string;
  stage: string;
  isTest: boolean;
  optedOut: boolean;
  mode: string;
  needs: string | null;
  objection: string | null;
  nextAction: string | null;
  followUpAt: string | null;
  profile?: { id: string; displayName: string; ownerKey: string };
}
export interface TestContact {
  id: string;
  phone: string;
  name: string;
  scenario: string | null;
}
export interface MessageView {
  id: string;
  direction: string;
  text: string;
  status: string;
  error: string | null;
  createdAt: string;
  clientKey: string;
}
export interface ActivityView {
  id: string;
  actor: string;
  text: string;
  createdAt: string;
}
export async function salesApi<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(`/api/god-mode/sales/${path}`, {
    method,
    cache: "no-store",
    ...(body !== undefined
      ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.error || "Gagal memuat Sales. Coba lagi.");
  return data;
}
export function timeLabel(value: string | null) {
  return value
    ? new Date(value).toLocaleString("id-ID", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "—";
}
