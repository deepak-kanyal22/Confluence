import { describe, expect, it } from "vitest";
import { cropRegion } from "@/lib/image/crop";
import { formatBytes, formatDuration, relativeTime, truncate } from "@/lib/utils/format";
import { signUpSchema, graphSchema, runRequestSchema } from "@/lib/validation";

describe("cropRegion", () => {
  it("converts percentages to pixels", () => {
    expect(
      cropRegion(1000, 500, { x: 10, y: 20, width: 50, height: 40 }),
    ).toEqual({ left: 100, top: 100, width: 500, height: 200 });
  });

  it("clamps overflow at the right and bottom edges", () => {
    const region = cropRegion(1000, 500, {
      x: 80,
      y: 80,
      width: 50,
      height: 50,
    });
    expect(region.left + region.width).toBeLessThanOrEqual(1000);
    expect(region.top + region.height).toBeLessThanOrEqual(500);
    expect(region.width).toBeGreaterThan(0);
    expect(region.height).toBeGreaterThan(0);
  });

  it("clamps negative and oversized values", () => {
    const region = cropRegion(800, 600, {
      x: -20,
      y: 200,
      width: 0,
      height: 500,
    });
    expect(region.left).toBe(0);
    expect(region.top).toBeLessThan(600);
    expect(region.width).toBeGreaterThanOrEqual(1);
    expect(region.height).toBeGreaterThanOrEqual(1);
  });

  it("uses the full image for 0/0/100/100", () => {
    expect(cropRegion(320, 240, { x: 0, y: 0, width: 100, height: 100 })).toEqual(
      { left: 0, top: 0, width: 320, height: 240 },
    );
  });

  it("rejects empty images", () => {
    expect(() => cropRegion(0, 0, { x: 0, y: 0, width: 50, height: 50 })).toThrow();
  });
});

describe("format helpers", () => {
  it("formats durations by magnitude", () => {
    expect(formatDuration(412)).toBe("412 ms");
    expect(formatDuration(1240)).toBe("1.24 s");
    expect(formatDuration(65_000)).toBe("1m 5s");
    expect(formatDuration(null)).toBe("—");
  });

  it("formats bytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("formats relative time", () => {
    const now = Date.parse("2026-01-10T12:00:00Z");
    expect(relativeTime("2026-01-10T11:59:50Z", now)).toBe("just now");
    expect(relativeTime("2026-01-10T11:30:00Z", now)).toBe("30 min ago");
    expect(relativeTime("2026-01-10T09:00:00Z", now)).toBe("3 hrs ago");
    expect(relativeTime("2026-01-09T12:00:00Z", now)).toBe("yesterday");
  });

  it("truncates with an ellipsis", () => {
    expect(truncate("abcdef", 4)).toBe("abc…");
    expect(truncate("abc", 4)).toBe("abc");
  });
});

describe("validation schemas", () => {
  it("normalises email casing", () => {
    const parsed = signUpSchema.parse({
      name: "Ada",
      email: "  ADA@Example.COM ",
      password: "a-long-password",
    });
    expect(parsed.email).toBe("ada@example.com");
  });

  it("rejects short passwords", () => {
    const result = signUpSchema.safeParse({
      name: "Ada",
      email: "ada@example.com",
      password: "short",
    });
    expect(result.success).toBe(false);
  });

  it("defaults graph version and run scope", () => {
    expect(graphSchema.parse({ nodes: [], edges: [] }).version).toBe(1);
    expect(runRequestSchema.parse({}).scope).toBe("FULL");
    expect(runRequestSchema.parse({}).nodeIds).toEqual([]);
  });

  it("rejects unknown node types", () => {
    const result = graphSchema.safeParse({
      nodes: [
        { id: "a", type: "malicious", position: { x: 0, y: 0 }, data: {} },
      ],
      edges: [],
    });
    expect(result.success).toBe(false);
  });
});
