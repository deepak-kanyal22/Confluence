import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WorkflowEditor } from "@/components/workflow/editor";
import { getSession } from "@/lib/auth/session";
import { getWorkflow } from "@/lib/workflows/service";

export const metadata: Metadata = { title: "Workflow editor" };
export const dynamic = "force-dynamic";

export default async function WorkflowPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/dashboard");

  const { id } = await params;
  const workflow = await getWorkflow(session.user.id, id);
  if (!workflow) notFound();

  return <WorkflowEditor workflow={workflow} />;
}
