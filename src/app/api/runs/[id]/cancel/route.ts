import { authenticate, fail, guardMutation, ok, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { cancelRun, isRunActive } from "@/lib/engine/run-service";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  try {
    const { id } = await params;
    const run = await prisma.run.findFirst({
      where: { id, userId: auth.user.id },
      select: { id: true, status: true },
    });
    if (!run) return fail(404, "Run not found");

    if (run.status !== "RUNNING") {
      return fail(409, "This run has already finished");
    }

    if (isRunActive(run.id)) {
      cancelRun(run.id);
      return ok({ cancelled: true });
    }

    // No live controller: the run was orphaned by a restart.
    await prisma.run.update({
      where: { id: run.id },
      data: {
        status: "CANCELLED",
        error: "Run cancelled",
        finishedAt: new Date(),
      },
    });
    return ok({ cancelled: true });
  } catch (error) {
    return serverError(error, "cancel run");
  }
}
