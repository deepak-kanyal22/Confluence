import {
  clientIp,
  fail,
  guardMutation,
  ok,
  readJson,
  serverError,
} from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { signInSchema } from "@/lib/validation";

// A real scrypt hash used when the email is unknown, so the response time does
// not reveal whether an account exists.
const DUMMY_HASH =
  "scrypt$32768$8$1$Y29uZmx1ZW5jZS1kdW1teS1zYWx0$spXyk4Rsw0yA7+gm2K6/ElZ7y9QxwCtIpmhaYj/NNt48Ng5iB2KhaWebr4489AV6hniKLXO+zM2MBRAcYQX9+g==";

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = signInSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Please check the form", parsed.error.flatten());
  }

  const { email, password } = parsed.data;
  const attemptKey = `sign-in:${clientIp(request)}:${email}`;
  const limit = rateLimit(attemptKey, 10, 15 * 60 * 1000);
  if (!limit.ok) {
    return fail(429, "Too many attempts. Wait a few minutes and try again.", {
      retryAfterMs: limit.retryAfterMs,
    });
  }

  try {
    const user = await prisma.user.findUnique({ where: { email } });
    const valid = await verifyPassword(
      user?.passwordHash ?? DUMMY_HASH,
      password,
    );

    if (!user || !valid) {
      return fail(401, "Email or password is incorrect");
    }

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
    });

    return ok({
      user: { id: user.id, name: user.name, email: user.email },
    });
  } catch (error) {
    return serverError(error, "sign-in");
  }
}
