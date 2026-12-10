import { authenticate, fail } from "@/lib/api";
import { readUpload } from "@/lib/uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ name: string }> };

/**
 * Serve an uploaded image. Files are private to their owner and immutable once
 * written (the filename contains a UUID), so they can be cached aggressively.
 */
export async function GET(_request: Request, { params }: Context) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  const { name } = await params;
  const file = await readUpload(name, auth.user.id);
  if (!file) return fail(404, "Image not found");

  return new Response(new Uint8Array(file.buffer), {
    headers: {
      "content-type": file.mimeType,
      "content-length": String(file.buffer.length),
      "cache-control": "private, max-age=31536000, immutable",
      "content-disposition": `inline; filename="${name}"`,
      "x-content-type-options": "nosniff",
    },
  });
}
