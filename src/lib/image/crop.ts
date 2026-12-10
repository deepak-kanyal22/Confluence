export type CropPercentages = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type PixelRegion = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

/**
 * Translate percentage crop bounds into pixel integers that stay inside the
 * source image, even when the requested region overflows an edge.
 */
export function cropRegion(
  sourceWidth: number,
  sourceHeight: number,
  bounds: CropPercentages,
): PixelRegion {
  if (!Number.isFinite(sourceWidth) || !Number.isFinite(sourceHeight)) {
    throw new Error("Invalid source dimensions");
  }
  if (sourceWidth < 1 || sourceHeight < 1) {
    throw new Error("Source image is empty");
  }

  const left = Math.round((sourceWidth * clamp(bounds.x, 0, 100)) / 100);
  const top = Math.round((sourceHeight * clamp(bounds.y, 0, 100)) / 100);
  const width = Math.max(
    1,
    Math.round((sourceWidth * clamp(bounds.width, 1, 100)) / 100),
  );
  const height = Math.max(
    1,
    Math.round((sourceHeight * clamp(bounds.height, 1, 100)) / 100),
  );

  return {
    left: clamp(left, 0, Math.max(0, sourceWidth - 1)),
    top: clamp(top, 0, Math.max(0, sourceHeight - 1)),
    width: clamp(width, 1, Math.max(1, sourceWidth - clamp(left, 0, sourceWidth - 1))),
    height: clamp(height, 1, Math.max(1, sourceHeight - clamp(top, 0, sourceHeight - 1))),
  };
}
