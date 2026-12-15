import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RunsView } from "@/components/runs/runs-view";
import { getSession } from "@/lib/auth/session";
import { listRuns, nextRunCursor } from "@/lib/runs/service";

export const metadata: Metadata = { title: "Runs" };
export const dynamic = "force-dynamic";

export default async function RunsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/runs");

  const limit = 60;
  const runs = await listRuns(session.user.id, { limit });
  return <RunsView initialRuns={runs} initialCursor={nextRunCursor(runs, limit)} />;
}
