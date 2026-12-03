import { redirect } from "next/navigation";
import { authorizePlatform } from "@/lib/god-auth";
import { ServerDashboard } from "@/components/god-mode/server-monitor/dashboard";

export const dynamic = "force-dynamic";
export default async function ServerPage() {
  const auth = await authorizePlatform(["SUPERADMIN"]);
  if (!auth.ok) redirect("/god-mode");
  return <ServerDashboard />;
}
