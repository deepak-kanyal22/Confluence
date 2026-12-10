import { fail, ok, readJson, serverError } from "@/lib/api";
import { authenticate, guardMutation } from "@/lib/api";
import {
  deleteWorkflow,
  getWorkflow,
  updateWorkflow,
  WorkflowError,
} from "@/lib/workflows/service";
import { updateWorkflowSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const workflow = await getWorkflow(auth.user.id, id);
    if (!workflow) return fail(404, "Workflow not found");
    return ok({ workflow });
  } catch (error) {
    return serverError(error, "get workflow");
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = updateWorkflowSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Invalid update", parsed.error.flatten());
  }

  try {
    const { id } = await params;
    const workflow = await updateWorkflow({
      userId: auth.user.id,
      id,
      name: parsed.data.name,
      description: parsed.data.description,
      graph: parsed.data.graph as never,
    });
    if (!workflow) return fail(404, "Workflow not found");
    return ok({ workflow });
  } catch (error) {
    if (error instanceof WorkflowError) {
      return fail(error.status, error.message);
    }
    return serverError(error, "update workflow");
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  try {
    const { id } = await params;
    const deleted = await deleteWorkflow(auth.user.id, id);
    if (!deleted) return fail(404, "Workflow not found");
    return ok({ ok: true });
  } catch (error) {
    return serverError(error, "delete workflow");
  }
}
