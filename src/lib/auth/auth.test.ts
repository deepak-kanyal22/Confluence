import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { rateLimit, resetRateLimits } from "@/lib/auth/rate-limit";

describe("password hashing", () => {
  it("verifies the correct password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(
      verifyPassword(hash, "correct horse battery staple"),
    ).resolves.toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct horse battery staple");
    await expect(verifyPassword(hash, "wrong password")).resolves.toBe(false);
  });

  it("salts every hash", async () => {
    const [a, b] = await Promise.all([
      hashPassword("same password"),
      hashPassword("same password"),
    ]);
    expect(a).not.toEqual(b);
    expect(a.startsWith("scrypt$")).toBe(true);
  });

  it("fails closed on malformed hashes", async () => {
    await expect(verifyPassword("not-a-hash", "x")).resolves.toBe(false);
    await expect(verifyPassword("scrypt$1$2$3$a$b", "x")).resolves.toBe(false);
    await expect(verifyPassword("", "x")).resolves.toBe(false);
  });
});

describe("rate limiter", () => {
  it("allows up to the limit then blocks", () => {
    resetRateLimits();
    const now = 1_000_000;
    for (let i = 0; i < 3; i += 1) {
      expect(rateLimit("k", 3, 1000, now).ok).toBe(true);
    }
    const blocked = rateLimit("k", 3, 1000, now);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBe(1000);
  });

  it("resets after the window", () => {
    resetRateLimits();
    expect(rateLimit("w", 1, 1000, 0).ok).toBe(true);
    expect(rateLimit("w", 1, 1000, 500).ok).toBe(false);
    expect(rateLimit("w", 1, 1000, 1001).ok).toBe(true);
  });

  it("isolates keys", () => {
    resetRateLimits();
    expect(rateLimit("a", 1, 1000, 0).ok).toBe(true);
    expect(rateLimit("b", 1, 1000, 0).ok).toBe(true);
  });
});
