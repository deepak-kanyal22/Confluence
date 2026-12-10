import { describe, expect, it } from "vitest";
import { formatBytes, formatDuration, relativeTime, truncate } from "@/lib/utils/format";

describe("formatDuration", () => {
  it("handles missing and sub-second values", () => {
    expect(formatDuration(null)).toBe("—");
    expect(formatDuration(undefined)).toBe("—");
    expect(formatDuration(0)).toBe("0 ms");
    expect(formatDuration(412)).toBe("412 ms");
  });

  it("scales precision with the value", () => {
    expect(formatDuration(1240)).toBe("1.24 s");
    expect(formatDuration(12_340)).toBe("12.3 s");
    expect(formatDuration(65_000)).toBe("1m 5s");
  });
});

describe("relativeTime", () => {
  const now = new Date("2026-06-01T12:00:00Z").getTime();

  it("describes recent timestamps", () => {
    expect(relativeTime(new Date(now - 5_000), now)).toBe("just now");
    expect(relativeTime(new Date(now - 5 * 60_000), now)).toBe("5 min ago");
    expect(relativeTime(new Date(now - 3 * 3_600_000), now)).toBe("3 hrs ago");
    expect(relativeTime(new Date(now - 26 * 3_600_000), now)).toBe("yesterday");
    expect(relativeTime(new Date(now - 3 * 86_400_000), now)).toBe("3 days ago");
  });

  it("falls back to a date for older timestamps", () => {
    const label = relativeTime(new Date("2026-01-15T12:00:00Z"), now);
    expect(label).toMatch(/Jan/);
  });

  it("returns unknown for invalid input", () => {
    expect(relativeTime("not-a-date", now)).toBe("unknown");
  });
});

describe("formatBytes", () => {
  it("picks a readable unit", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1.5 MB");
  });
});

describe("truncate", () => {
  it("only shortens when needed", () => {
    expect(truncate("short", 10)).toBe("short");
    expect(truncate("abcdef", 4)).toBe("abc…");
  });
});
