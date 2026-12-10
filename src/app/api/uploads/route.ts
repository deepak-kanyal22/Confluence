import { authenticate, fail, guardMutation, ok, serverError } from "@/lib/api";
import { rateLimit } from "@/lib/auth/rate-limit";
import { storeImage } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_FORM_BYTES = 25 * 1024 * 1024;

export async function POST(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const limit = rateLimit(`upload:${auth.user.id}`, 40, 60 * 1000);
  if (!limit.ok) {
    return fail(429, "Too many uploads. Wait a moment and try again.");
  }

  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_FORM_BYTES) {
    return fail(413, "Upload is too large");
  }

  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File)) {
      return fail(400, "Attach an image in the `file` field");
    }
    if (file.size === 0) {
      return fail(400, "The file is empty");
    }
    if (file.size > MAX_FORM_BYTES) {
      return fail(413, "Upload is too large");
    }
    if (file.type && !file.type.startsWith("image/")) {
      return fail(415, "Only image uploads are supported");
    }

    const stored = await storeImage(
      new Uint8Array(await file.arrayBuffer()),
      auth.user.id,
    );
    return ok(stored, 201);
  } catch (error) {
    if (error instanceof Error && /image|large|format|empty/i.test(error.message)) {
      return fail(422, error.message);
    }
    return serverError(error, "upload image");
  }
}
