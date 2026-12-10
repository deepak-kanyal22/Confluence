import { prisma } from "@/lib/db";
import { aiStatus } from "@/lib/ai/status";

export const dynamic = "force-dynamic";

/**
 * Deployment probe. Reports database reachability and whether AI is available
 * without exposing credentials or user data.
 */
export async function GET() {
  const started = Date.now();
  let database = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = true;
  } catch {
    database = false;
  }

  const ai = aiStatus();
  const body = {
    status: database ? "ok" : "degraded",
    database,
    ai: ai.available,
    provider: ai.activeProvider,
    uptimeSeconds: Math.round(process.uptime()),
    latencyMs: Date.now() - started,
    timestamp: new Date().toISOString(),
  };

  return Response.json(body, {
    status: database ? 200 : 503,
    headers: { "cache-control": "no-store" },
  });
}
