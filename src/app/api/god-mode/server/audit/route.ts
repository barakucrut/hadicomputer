import { authorizePlatform } from "@/lib/god-auth";
import {
  cachedStorageAudit,
  startStorageAudit,
} from "@/lib/server-monitor/storage-audit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const auth = await authorizePlatform(["SUPERADMIN"]);
  if (!auth.ok) return auth.response;
  return Response.json(
    { audit: cachedStorageAudit() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST() {
  const auth = await authorizePlatform(["SUPERADMIN"]);
  if (!auth.ok) return auth.response;
  try {
    return Response.json(
      { audit: await startStorageAudit() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[server-monitor] Storage audit failed", error);
    return Response.json(
      {
        error:
          "Audit belum selesai karena referensi atau file gagal dibaca. Coba lagi setelah kondisi server pulih.",
      },
      { status: 500 },
    );
  }
}
