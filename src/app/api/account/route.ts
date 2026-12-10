import { authenticate, fail, guardMutation, ok, readJson, serverError } from "@/lib/api";
import { verifyPassword } from "@/lib/auth/password";
import { destroySession, getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { deleteUploadsForUser } from "@/lib/uploads";
import { deleteAccountSchema, updateProfileSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = updateProfileSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Invalid profile", parsed.error.flatten());
  }

  try {
    const user = await prisma.user.update({
      where: { id: auth.user.id },
      data: { name: parsed.data.name },
      select: { id: true, name: true, email: true },
    });
    return ok({ user });
  } catch (error) {
    return serverError(error, "update profile");
  }
}

export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session) return fail(401, "You need to sign in");
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = deleteAccountSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Confirm your password", parsed.error.flatten());
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true },
    });
    if (!user) return fail(401, "You need to sign in");

    const valid = await verifyPassword(user.passwordHash, parsed.data.password);
    if (!valid) return fail(403, "That password is incorrect");

    // Remove files first; the database cascade handles rows.
    await deleteUploadsForUser(session.user.id);
    await prisma.user.delete({ where: { id: session.user.id } });
    await destroySession();

    return ok({ ok: true });
  } catch (error) {
    return serverError(error, "delete account");
  }
}
