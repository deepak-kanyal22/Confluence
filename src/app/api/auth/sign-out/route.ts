import { guardMutation, ok, serverError } from "@/lib/api";
import { destroySession } from "@/lib/auth/session";

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  try {
    await destroySession();
    return ok({ ok: true });
  } catch (error) {
    return serverError(error, "sign-out");
  }
}
