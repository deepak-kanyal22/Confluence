import {
  clientIp,
  fail,
  guardMutation,
  isUniqueViolation,
  ok,
  readJson,
  serverError,
} from "@/lib/api";
import { hashPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { createSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { signUpSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const limit = rateLimit(`sign-up:${clientIp(request)}`, 8, 60 * 60 * 1000);
  if (!limit.ok) {
    return fail(429, "Too many accounts created. Try again later.", {
      retryAfterMs: limit.retryAfterMs,
    });
  }

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = signUpSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Please check the form", parsed.error.flatten());
  }

  const { name, email, password } = parsed.data;

  try {
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        settings: { create: {} },
      },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    await createSession(user.id, {
      userAgent: request.headers.get("user-agent"),
    });

    return ok({ user }, 201);
  } catch (error) {
    if (isUniqueViolation(error)) {
      return fail(409, "An account with this email already exists");
    }
    return serverError(error, "sign-up");
  }
}
