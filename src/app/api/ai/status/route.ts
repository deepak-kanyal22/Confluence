import { authenticate, ok } from "@/lib/api";
import { aiStatus } from "@/lib/ai/status";

export const dynamic = "force-dynamic";

// Reports which providers are configured without exposing any credentials.
export async function GET() {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  return ok(aiStatus());
}
