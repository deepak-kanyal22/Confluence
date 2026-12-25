import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth/password";
import {
  basicAuthConfig,
  encodeBasicAuthHash,
  isBasicAuthAuthorized,
  parseBasicAuthorization,
  resetBasicAuthCache,
} from "@/lib/basic-auth";

const ENV_KEYS = ["APP_BASIC_AUTH_USER", "APP_BASIC_AUTH_HASH"] as const;
const originalEnv = Object.fromEntries(
  ENV_KEYS.map((key) => [key, process.env[key]]),
);

function header(user: string, password: string): string {
  return `Basic ${Buffer.from(`${user}:${password}`).toString("base64")}`;
}

function restoreEnv(): void {
  for (const key of ENV_KEYS) {
    const value = originalEnv[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

let passwordHash = "";

beforeAll(async () => {
  passwordHash = await hashPassword("correct horse battery staple");
});

afterEach(() => {
  restoreEnv();
  resetBasicAuthCache();
});

describe("app-level basic auth", () => {
  it("is disabled when neither variable is configured", async () => {
    delete process.env.APP_BASIC_AUTH_USER;
    delete process.env.APP_BASIC_AUTH_HASH;
    expect(basicAuthConfig()).toBeNull();
    await expect(isBasicAuthAuthorized(null)).resolves.toBe(true);
  });

  it("fails closed when only one variable is configured", async () => {
    process.env.APP_BASIC_AUTH_USER = "admin";
    delete process.env.APP_BASIC_AUTH_HASH;
    expect(basicAuthConfig()).not.toBeNull();
    await expect(isBasicAuthAuthorized(header("admin", "anything"))).resolves.toBe(false);
    await expect(isBasicAuthAuthorized(null)).resolves.toBe(false);
  });

  it("accepts the configured credentials", async () => {
    process.env.APP_BASIC_AUTH_USER = "admin";
    process.env.APP_BASIC_AUTH_HASH = passwordHash;
    await expect(
      isBasicAuthAuthorized(header("admin", "correct horse battery staple")),
    ).resolves.toBe(true);
  });

  it("accepts the environment-safe encoded hash from npm run auth:hash", async () => {
    process.env.APP_BASIC_AUTH_USER = "admin";
    process.env.APP_BASIC_AUTH_HASH = encodeBasicAuthHash(passwordHash);
    await expect(
      isBasicAuthAuthorized(header("admin", "correct horse battery staple")),
    ).resolves.toBe(true);
    await expect(isBasicAuthAuthorized(header("admin", "wrong"))).resolves.toBe(false);
  });

  it("rejects wrong passwords, usernames, and malformed headers", async () => {
    process.env.APP_BASIC_AUTH_USER = "admin";
    process.env.APP_BASIC_AUTH_HASH = passwordHash;

    await expect(isBasicAuthAuthorized(null)).resolves.toBe(false);
    await expect(isBasicAuthAuthorized("Bearer something")).resolves.toBe(false);
    await expect(isBasicAuthAuthorized("Basic not-base64!")).resolves.toBe(false);
    await expect(isBasicAuthAuthorized(header("admin", "wrong password"))).resolves.toBe(false);
    await expect(isBasicAuthAuthorized(header("root", "correct horse battery staple"))).resolves.toBe(false);
  });

  it("supports colons and unicode in passwords", async () => {
    const unicodeHash = await hashPassword("pässwörd:with:colons");
    process.env.APP_BASIC_AUTH_USER = "admin";
    process.env.APP_BASIC_AUTH_HASH = unicodeHash;
    await expect(
      isBasicAuthAuthorized(header("admin", "pässwörd:with:colons")),
    ).resolves.toBe(true);
  });

  it("does not reuse a verification after the password hash changes", async () => {
    process.env.APP_BASIC_AUTH_USER = "admin";
    process.env.APP_BASIC_AUTH_HASH = passwordHash;
    const good = header("admin", "correct horse battery staple");
    await expect(isBasicAuthAuthorized(good)).resolves.toBe(true);

    process.env.APP_BASIC_AUTH_HASH = await hashPassword("a different password");
    await expect(isBasicAuthAuthorized(good)).resolves.toBe(false);
  });

  it("parses only a single Basic scheme credential pair", () => {
    expect(parseBasicAuthorization(header("admin", "a:b"))).toEqual({
      user: "admin",
      password: "a:b",
    });
    expect(parseBasicAuthorization(`Bearer ${header("admin", "pw")}`)).toBeNull();
    expect(parseBasicAuthorization(null)).toBeNull();
  });
});
