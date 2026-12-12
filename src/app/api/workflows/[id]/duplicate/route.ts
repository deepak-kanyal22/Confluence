import { authenticate, fail, guardMutation, ok, serverError } from "@/lib/api";
import { duplicateWorkflow } from "@/lib/workflows/service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  try {
    const { id } = await params;
    const copy = await duplicateWorkflow(auth.user.id, id);
    if (!copy) return fail(404, "Workflow not found");
    return ok(copy, 201);
  } catch (error) {
    return serverError(error, "duplicate workflow");
  }
}
