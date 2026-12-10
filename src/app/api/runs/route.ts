import { authenticate, ok, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

// GET /api/runs — recent runs across every workflow the user owns.
export async function GET(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const limit = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("limit") ?? "40") || 40),
  );
  const workflowId = url.searchParams.get("workflowId") ?? undefined;

  try {
    const runs = await prisma.run.findMany({
      where: { userId: auth.user.id, ...(workflowId ? { workflowId } : {}) },
      orderBy: { startedAt: "desc" },
      take: limit,
      select: {
        id: true,
        status: true,
        scope: true,
        durationMs: true,
        error: true,
        startedAt: true,
        finishedAt: true,
        workflow: { select: { id: true, name: true } },
        _count: { select: { nodeRuns: true } },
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
    return serverError(error, "list recent runs");
  }
}
