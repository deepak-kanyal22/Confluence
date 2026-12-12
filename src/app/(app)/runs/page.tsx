import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RunsView } from "@/components/runs/runs-view";
import { getSession } from "@/lib/auth/session";
import { listRuns } from "@/lib/runs/service";

export const metadata: Metadata = { title: "Runs" };
export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/runs");

  const runs = await listRuns(session.user.id, { limit: 60 });
  return <RunsView initialRuns={runs} />;
}
