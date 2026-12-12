import { authenticate, fail, guardMutation, ok, readJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { startRun, RunError } from "@/lib/engine/run-service";
import { getWorkflow } from "@/lib/workflows/service";
import { runRequestSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const workflow = await prisma.workflow.findFirst({
      where: { id, userId: auth.user.id },
      select: { id: true },
    });
    if (!workflow) return fail(404, "Workflow not found");

    const runs = await prisma.run.findMany({
      where: { workflowId: id },
      orderBy: { startedAt: "desc" },
      take: 40,
      select: {
        id: true,
        status: true,
        scope: true,
        durationMs: true,
        error: true,
        startedAt: true,
        finishedAt: true,
        _count: { select: { nodeRuns: true } },
        workflow: { select: { id: true, name: true } },
      },
    });

    return ok({
      runs: runs.map((run) => ({
        id: run.id,
        status: run.status,
        scope: run.scope,
        durationMs: run.durationMs,
        error: run.error,
        startedAt: run.startedAt.toISOString(),
        finishedAt: run.finishedAt?.toISOString() ?? null,
        nodeCount: run._count.nodeRuns,
        workflow: run.workflow,
      })),
    });
  } catch (error) {
    return serverError(error, "list runs");
  }
}

export async function POST(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = runRequestSchema.safeParse(body.value ?? {});
  if (!parsed.success) {
    return fail(422, "Invalid run request", parsed.error.flatten());
  }

  try {
    const { id } = await params;
    // Always run the persisted graph: autosave completes before the client
    // posts, and the server never trusts a graph supplied at run time.
    const workflow = await getWorkflow(auth.user.id, id);
    if (!workflow) return fail(404, "Workflow not found");

    const { runId } = await startRun({
      userId: auth.user.id,
      workflowId: id,
      graph: workflow.graph,
      scope: parsed.data.scope,
      nodeIds: parsed.data.nodeIds,
    });

    return ok({ runId }, 201);
  } catch (error) {
    if (error instanceof RunError) {
      return fail(error.status, error.message);
    }
    return serverError(error, "start run");
  }
}
