import sharp from "sharp";
import type { NodeExecutor } from "@/lib/engine/types";
import { cropRegion } from "@/lib/image/crop";
import { loadImageBytes, storeProcessedImage } from "@/lib/uploads";

const numberOr = (value: unknown, fallback: number): number =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;

/**
 * Crop an image by percentage bounds using sharp. Everything happens locally:
 * the source is read from an upload or fetched remote, cropped, re-encoded as
 * WebP, and stored as a new upload owned by the run's user.
 */
export const cropExecutor: NodeExecutor = async ({
  node,
  inputs,
  userId,
  signal,
}) => {
  if (signal.aborted) throw new Error("Run cancelled");

  const reference = inputs.image?.[0] ?? node.data.imageUrl;
  if (typeof reference !== "string" || !reference.trim()) {
    throw new Error("Connect an image to the Crop node");
  }

  const { buffer } = await loadImageBytes(reference, userId);
  if (signal.aborted) throw new Error("Run cancelled");

  let width = 0;
  let height = 0;
  try {
    const metadata = await sharp(buffer, {
      limitInputPixels: 40_000_000,
    }).metadata();
    width = metadata.width ?? 0;
    height = metadata.height ?? 0;
  } catch {
    throw new Error("The source is not a readable image");
  }
  if (!width || !height) throw new Error("Could not read image dimensions");

  const region = cropRegion(width, height, {
    x: numberOr(node.data.x, 0),
    y: numberOr(node.data.y, 0),
    width: numberOr(node.data.width, 100),
    height: numberOr(node.data.height, 100),
  });

  const { data, info } = await sharp(buffer, { limitInputPixels: 40_000_000 })
    .rotate()
    .extract(region)
    .webp({ quality: 90, effort: 4 })
    .toBuffer({ resolveWithObject: true });

  const stored = await storeProcessedImage(data, userId, {
    width: info.width,
    height: info.height,
  });

  return {
    image: stored.url,
    width: stored.width,
    height: stored.height,
    region,
  };
};
