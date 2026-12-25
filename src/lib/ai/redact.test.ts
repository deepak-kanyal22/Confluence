import { describe, expect, it } from "vitest";
import { redactSecrets } from "@/lib/ai/redact";

describe("redactSecrets", () => {
  it("removes configured secret values", () => {
    const secret = "sk-test-secret-value-1234567890";
    expect(redactSecrets(`Invalid key: ${secret}.`, [secret])).toBe(
      "Invalid key: [redacted].",
    );
  });

  it("redacts every occurrence and multiple secrets", () => {
    const a = "AQ.TestGeminiKeyValue123456";
    const b = "sk-test-openai-key-value-123456";
    expect(redactSecrets(`${a} and ${b} and ${a}`, [a, b])).toBe(
      "[redacted] and [redacted] and [redacted]",
    );
  });

  it("ignores missing, blank, or trivially short values", () => {
    expect(redactSecrets("unchanged text", [undefined, null, "", "short"])).toBe(
      "unchanged text",
    );
  });
});
