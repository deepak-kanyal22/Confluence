import { fail, ok, readJson, serverError } from "@/lib/api";
import { authenticate, guardMutation } from "@/lib/api";
import {
  createWorkflow,
  listWorkflows,
  WorkflowError,
} from "@/lib/workflows/service";
import { createWorkflowSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    return ok({ workflows: await listWorkflows(auth.user.id) });
  } catch (error) {
    return serverError(error, "list workflows");
  }
}

export async function POST(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = createWorkflowSchema.safeParse(body.value ?? {});
  if (!parsed.success) {
    return fail(422, "Invalid workflow", parsed.error.flatten());
  }

  try {
    const workflow = await createWorkflow({
      userId: auth.user.id,
      name: parsed.data.name,
      description: parsed.data.description,
      graph: parsed.data.graph as never,
    });
    return ok(workflow, 201);
  } catch (error) {
    if (error instanceof WorkflowError) {
      return fail(error.status, error.message);
    }
    return serverError(error, "create workflow");
  }
}
