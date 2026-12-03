import { authorizePlatform } from "@/lib/god-auth";
import { getServerReport } from "@/lib/server-monitor/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const auth = await authorizePlatform(["SUPERADMIN"]);
  if (!auth.ok) return auth.response;
  try {
    return Response.json(
      { report: await getServerReport() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("[server-monitor] Metrics unavailable", error);
    return Response.json(
      { error: "Metrik server belum dapat dibaca. Silakan coba lagi." },
      { status: 500 },
    );
  }
}
