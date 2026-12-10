import { authenticate, ok, serverError } from "@/lib/api";
import { listRuns, nextRunCursor } from "@/lib/runs/service";

export const dynamic = "force-dynamic";

// GET /api/runs — recent runs across every workflow the user owns.
export async function GET(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? "40") || 40));
  const workflowId = url.searchParams.get("workflowId") ?? undefined;
  const before = url.searchParams.get("before") ?? undefined;

  try {
    const runs = await listRuns(auth.user.id, { limit, workflowId, before });
    return ok({ runs, nextCursor: nextRunCursor(runs, limit) });
  } catch (error) {
    return serverError(error, "list recent runs");
  }
}
