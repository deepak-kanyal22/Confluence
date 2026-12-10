import { authenticate, ok, serverError } from "@/lib/api";
import { listRuns } from "@/lib/runs/service";

export const dynamic = "force-dynamic";

// GET /api/runs — recent runs across every workflow the user owns.
export async function GET(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  const url = new URL(request.url);
  const limit = Number(url.searchParams.get("limit") ?? "40") || 40;
  const workflowId = url.searchParams.get("workflowId") ?? undefined;

  try {
    return ok({ runs: await listRuns(auth.user.id, { limit, workflowId }) });
  } catch (error) {
    return serverError(error, "list recent runs");
  }
}
