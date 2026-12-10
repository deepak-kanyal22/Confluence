import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DashboardView } from "@/components/workflows/dashboard-view";
import { getSession } from "@/lib/auth/session";
import { listWorkflows } from "@/lib/workflows/service";

export const metadata: Metadata = { title: "Workflows" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/dashboard");

  const workflows = await listWorkflows(session.user.id);

  return <DashboardView workflows={workflows} />;
}
