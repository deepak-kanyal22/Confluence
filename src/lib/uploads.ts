import "server-only";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { prisma } from "@/lib/db";
import { maxUploadBytes } from "@/lib/env";

const DATA_DIR = process.env.DATA_DIR?.trim() || ".data";
const UPLOAD_DIR = path.resolve(process.cwd(), DATA_DIR, "uploads");

const ALLOWED_FORMATS = new Set([
  "jpeg",
  "png",
  "webp",
  "gif",
  "avif",
  "tiff",
]);

const FILENAME_PATTERN = /^[a-f0-9-]{36}\.webp$/;

export type StoredImage = {
  filename: string;
  url: string;
  mimeType: string;
  size: number;
  width: number;
  height: number;
};

export function uploadUrl(filename: string): string {
  return `/api/files/${filename}`;
}

async function ensureDir(): Promise<void> {
  await mkdir(UPLOAD_DIR, { recursive: true });
}

/**
 * Validate, normalise and persist an uploaded image.
 *
 * Every image is decoded by sharp — which rejects malformed files — rotated to
 * match EXIF orientation, and re-encoded as WebP. Re-encoding strips metadata
 * (including GPS) and guarantees the stored bytes are a real image.
 */
export async function storeImage(
  input: Buffer | Uint8Array,
  userId: string,
): Promise<StoredImage> {
  const buffer = Buffer.from(input);
  if (!buffer.length) throw new Error("The uploaded file is empty");
  if (buffer.length > maxUploadBytes()) {
    throw new Error(
      `Image is larger than ${Math.round(maxUploadBytes() / (1024 * 1024))} MB`,
    );
  }

  let data: Buffer;
  let info: { width: number; height: number; size: number };
  try {
    const image = sharp(buffer, {
      limitInputPixels: 40_000_000,
      failOn: "error",
    });
    const metadata = await image.metadata();
    if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
      throw new Error("Unsupported image format");
    }
    if (!metadata.width || !metadata.height) {
      throw new Error("Could not read image dimensions");
    }

    const encoded = await image
      .rotate()
      .webp({ quality: 88, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    data = encoded.data;
    info = encoded.info;
  } catch (error) {
    throw new Error(
      `That file is not a readable image (${error instanceof Error ? error.message : "unknown error"})`,
    );
  }

  await ensureDir();
  const filename = `${randomUUID()}.webp`;
  const target = path.join(UPLOAD_DIR, filename);
  await writeFile(target, data);

  try {
    await prisma.upload.create({
      data: {
        userId,
        filename,
        mimeType: "image/webp",
        size: info.size,
        width: info.width,
        height: info.height,
      },
    });
  } catch (error) {
    await unlink(target).catch(() => {});
    throw error;
  }

  return {
    filename,
    url: uploadUrl(filename),
    mimeType: "image/webp",
    size: info.size,
    width: info.width,
    height: info.height,
  };
}

/** Store already-processed WebP bytes (crop output) without re-encoding. */
export async function storeProcessedImage(
  data: Buffer,
  userId: string,
  dimensions: { width: number; height: number },
): Promise<StoredImage> {
  await ensureDir();
  const filename = `${randomUUID()}.webp`;
  await writeFile(path.join(UPLOAD_DIR, filename), data);
  try {
    await prisma.upload.create({
      data: {
        userId,
        filename,
        mimeType: "image/webp",
        size: data.length,
        width: dimensions.width,
        height: dimensions.height,
      },
    });
  } catch (error) {
    await unlink(path.join(UPLOAD_DIR, filename)).catch(() => {});
    throw error;
  }
  return {
    filename,
    url: uploadUrl(filename),
    mimeType: "image/webp",
    size: data.length,
    ...dimensions,
  };
}

/** Load an upload owned by the given user, or null. */
export async function readUpload(
  filename: string,
  userId?: string,
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!FILENAME_PATTERN.test(filename)) return null;
  const record = await prisma.upload.findUnique({ where: { filename } });
  if (!record) return null;
  if (userId && record.userId !== userId) return null;

  try {
    const buffer = await readFile(path.join(UPLOAD_DIR, filename));
    return { buffer, mimeType: record.mimeType };
  } catch {
    return null;
  }
}

export async function deleteUploadsForUser(userId: string): Promise<void> {
  const uploads = await prisma.upload.findMany({ where: { userId } });
  await Promise.all(
    uploads.map((upload) =>
      unlink(path.join(UPLOAD_DIR, upload.filename)).catch(() => {}),
    ),
  );
}

/* ── Resolving image references for executors ─────────────────────────────── */

const MAX_REMOTE_BYTES = 15 * 1024 * 1024;
const LOCAL_URL = /^\/api\/files\/([a-f0-9-]{36}\.webp)$/;

/** Reject obvious SSRF targets before fetching a user-supplied URL. */
function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host === "0.0.0.0" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal")
  ) {
    return true;
  }
  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd")) {
    return true;
  }
  return false;
}

/**
 * Read image bytes from a local upload or a remote URL. Local references never
 * leave the process; remote fetches are size-capped and SSRF-filtered.
 */
export async function loadImageBytes(
  reference: string,
  userId: string,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const trimmed = reference.trim();
  if (!trimmed) throw new Error("Image reference is empty");

  const local = trimmed.match(LOCAL_URL);
  if (local) {
    const file = await readUpload(local[1], userId);
    if (!file) throw new Error("Image not found for this account");
    return file;
  }

  if (trimmed.startsWith("data:")) {
    const match = trimmed.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
    if (!match) throw new Error("Unsupported data URL");
    return {
      buffer: Buffer.from(match[2], "base64"),
      mimeType: match[1],
    };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    throw new Error("Image reference must be an uploaded file or an http(s) URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) image URLs are supported");
  }
  if (isBlockedHost(url.hostname)) {
    throw new Error("That host is not allowed");
  }

  const response = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(20_000),
    headers: { accept: "image/*" },
  });
  if (!response.ok) {
    throw new Error(`Could not download image (HTTP ${response.status})`);
  }

  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > MAX_REMOTE_BYTES) {
    throw new Error("Remote image is too large");
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_REMOTE_BYTES) {
    throw new Error("Remote image is too large or empty");
  }
  return {
    buffer,
    mimeType: response.headers.get("content-type") ?? "image/jpeg",
  };
}

export async function imageToDataUrl(
  reference: string,
  userId: string,
): Promise<string> {
  const { buffer, mimeType } = await loadImageBytes(reference, userId);
  const mime = mimeType.startsWith("image/") ? mimeType : "image/png";
  return `data:${mime};base64,${buffer.toString("base64")}`;
}
