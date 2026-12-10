import { authenticate, fail, ok, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const run = await prisma.run.findFirst({
      where: { id, userId: auth.user.id },
      include: {
        workflow: { select: { id: true, name: true } },
        nodeRuns: { orderBy: { startedAt: "asc" } },
      },
    });
    if (!run) return fail(404, "Run not found");
    return ok({ run });
  } catch (error) {
    return serverError(error, "get run");
  }
}
