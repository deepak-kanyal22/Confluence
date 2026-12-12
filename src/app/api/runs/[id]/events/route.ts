import { authenticate, fail, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { runEvents } from "@/lib/engine/events";
import { isRunActive } from "@/lib/engine/run-service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const TERMINAL = new Set(["SUCCESS", "FAILED", "PARTIAL", "CANCELLED"]);

type Context = { params: Promise<{ id: string }> };

/**
 * Server-Sent Events stream for one run.
 *
 * The first frame is a full snapshot of the run and its node rows, so a client
 * that reconnects mid-run (or opens the panel after the run finished) always
 * converges on the authoritative state. Subsequent frames are live engine
 * events.
 */
export async function GET(request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const { id } = await params;
    const run = await prisma.run.findFirst({
      where: { id, userId: auth.user.id },
      include: {
        nodeRuns: { orderBy: { startedAt: "asc" } },
      },
    });
    if (!run) return fail(404, "Run not found");

    let status = run.status;
    if (status === "RUNNING" && !isRunActive(run.id)) {
      // The process that owned this run is gone (restart or deploy).
      status = "FAILED";
      await prisma.run
        .update({
          where: { id: run.id },
          data: {
            status: "FAILED",
            error: "Run was interrupted before it finished.",
            finishedAt: new Date(),
          },
        })
        .catch(() => {});
    }

    const snapshot = {
      kind: "snapshot" as const,
      run: {
        id: run.id,
        workflowId: run.workflowId,
        status,
        scope: run.scope,
        error:
          status === "FAILED" && run.status === "RUNNING"
            ? "Run was interrupted before it finished."
            : run.error,
        durationMs: run.durationMs,
        startedAt: run.startedAt.toISOString(),
        finishedAt: run.finishedAt?.toISOString() ?? null,
      },
      nodes: run.nodeRuns.map((nodeRun) => ({
        nodeId: nodeRun.nodeId,
        nodeType: nodeRun.nodeType,
        nodeLabel: nodeRun.nodeLabel,
        status: nodeRun.status,
        inputs: nodeRun.inputs,
        output: nodeRun.output,
        error: nodeRun.error,
        durationMs: nodeRun.durationMs,
        startedAt: nodeRun.startedAt?.toISOString() ?? null,
        finishedAt: nodeRun.finishedAt?.toISOString() ?? null,
      })),
    };

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        // Declared before the handlers that close over it, assigned on subscribe.
        let unsubscribe: (() => void) | undefined; // eslint-disable-line prefer-const

        const send = (payload: unknown) => {
          if (closed) return;
          try {
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify(payload)}\n\n`),
            );
          } catch {
            cleanup();
          }
        };

        const heartbeat = setInterval(() => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(": ping\n\n"));
          } catch {
            cleanup();
          }
        }, 15_000);

        function cleanup() {
          if (closed) return;
          closed = true;
          clearInterval(heartbeat);
          unsubscribe?.();
          try {
            controller.close();
          } catch {
            // Already closed by the client.
          }
        }

        request.signal.addEventListener("abort", cleanup);

        send(snapshot);

        if (TERMINAL.has(status) || status === "PENDING") {
          cleanup();
          return;
        }

        // Replay buffered events before subscribing; both calls are synchronous,
        // so no event can slip between them.
        const buffered = runEvents.history(run.id);
        unsubscribe = runEvents.subscribe(run.id, (event) => {
          send(event);
          if (event.type === "run:update" && TERMINAL.has(event.status)) {
            setTimeout(cleanup, 50);
          }
        });
        for (const event of buffered) send(event);
      },
    });

    return new Response(stream, {
      headers: {
        "content-type": "text/event-stream; charset=utf-8",
        "cache-control": "no-cache, no-transform",
        connection: "keep-alive",
        "x-accel-buffering": "no",
      },
    });
  } catch (error) {
    return serverError(error, "run events");
  }
}
