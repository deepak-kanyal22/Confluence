import { authenticate, clientIp, fail, guardMutation, ok, readJson, serverError } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit } from "@/lib/auth/rate-limit";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { changePasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "You need to sign in");
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const limit = rateLimit(
    `password:${clientIp(request)}:${session.user.id}`,
    6,
    15 * 60 * 1000,
  );
  if (!limit.ok) return fail(429, "Too many attempts. Try again later.");

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = changePasswordSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Check the password form", parsed.error.flatten());
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });
    if (!user) return fail(401, "You need to sign in");

    const valid = await verifyPassword(
      user.passwordHash,
      parsed.data.currentPassword,
    );
    if (!valid) return fail(403, "Your current password is incorrect");

    await prisma.user.update({
      where: { id: session.user.id },
      data: { passwordHash: await hashPassword(parsed.data.newPassword) },
    });

    // Sign out every other device, keep this session alive.
    await prisma.session.deleteMany({
      where: { userId: session.user.id, id: { not: session.sessionId } },
    });

    return ok({ ok: true });
  } catch (error) {
    return serverError(error, "change password");
  }
}
