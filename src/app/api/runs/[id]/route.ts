import { authenticate, fail, ok, serverError } from "@/lib/api";
import { getRunDetail } from "@/lib/runs/service";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const run = await getRunDetail(auth.user.id, id);
    if (!run) return fail(404, "Run not found");
    return ok({ run });
  } catch (error) {
    return serverError(error, "get run");
  }
}
