import { redirect } from "next/navigation";
import { authorizePlatform } from "@/lib/god-auth";
import { ALL_PLATFORM_ROLES } from "@/lib/platform-access";
import { SalesWorkspace } from "@/components/god-mode/sales/workspace";
export const dynamic = "force-dynamic";
export default async function SalesPage() {
  const auth = await authorizePlatform(ALL_PLATFORM_ROLES);
  if (!auth.ok) redirect("/god-mode/login");
  return <SalesWorkspace />;
}
