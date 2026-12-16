import { redirect } from "next/navigation";
import { loadDashboardServerData } from "@/lib/dashboard/serverData";
import { DashboardCommandCenter } from "@/components/dashboard/DashboardCommandCenter";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const payload = await loadDashboardServerData();
  if (!payload) {
    redirect("/login?redirect=/dashboard");
  }

  return <DashboardCommandCenter initialData={payload} />;
}
