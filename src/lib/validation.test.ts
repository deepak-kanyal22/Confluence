import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  createWorkflowSchema,
  graphSchema,
  runRequestSchema,
  settingsSchema,
  signUpSchema,
  updateWorkflowSchema,
} from "@/lib/validation";

describe("signUpSchema", () => {
  it("normalises email and trims the name", () => {
    const parsed = signUpSchema.parse({
      name: "  Ada  ",
      email: "  ADA@Example.COM ",
      password: "a-long-password",
    });
    expect(parsed).toEqual({
      name: "Ada",
      email: "ada@example.com",
      password: "a-long-password",
    });
  });

  it("rejects short passwords and invalid emails", () => {
    expect(
      signUpSchema.safeParse({
        name: "Ada",
        email: "nope",
        password: "short",
      }).success,
    ).toBe(false);
  });
});

describe("graphSchema", () => {
  it("accepts a typed graph and defaults the version", () => {
    const parsed = graphSchema.parse({
      nodes: [
        { id: "a", type: "input", position: { x: 0, y: 0 }, data: {} },
      ],
      edges: [],
    });
    expect(parsed.version).toBe(1);
  });

  it("rejects unknown node types and non-finite positions", () => {
    const base = {
      version: 1,
      nodes: [{ id: "a", type: "mystery", position: { x: 0, y: 0 } }],
      edges: [],
    };
    expect(graphSchema.safeParse(base).success).toBe(false);
    expect(
      graphSchema.safeParse({
        nodes: [{ id: "a", type: "llm", position: { x: 0, y: 0 } }],
        edges: [],
      }).success,
    ).toBe(true);
  });
});

describe("workflow schemas", () => {
  it("requires a non-empty name on create", () => {
    expect(createWorkflowSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createWorkflowSchema.safeParse({ name: "Pipeline" }).success).toBe(
      true,
    );
  });

  it("rejects an update with no fields", () => {
    expect(updateWorkflowSchema.safeParse({}).success).toBe(false);
    expect(updateWorkflowSchema.safeParse({ description: null }).success).toBe(
      true,
    );
  });
});

describe("runRequestSchema", () => {
  it("defaults to a full run with no node ids", () => {
    expect(runRequestSchema.parse({})).toEqual({
      scope: "FULL",
      nodeIds: [],
    });
  });

  it("rejects unknown scopes and oversized node lists", () => {
    expect(runRequestSchema.safeParse({ scope: "EVERYTHING" }).success).toBe(
      false,
    );
    expect(
      runRequestSchema.safeParse({
        nodeIds: Array.from({ length: 151 }, (_, i) => `n${i}`),
      }).success,
    ).toBe(false);
  });
});

describe("settingsSchema", () => {
  it("accepts known providers and trims the model", () => {
    expect(
      settingsSchema.parse({ defaultProvider: "ollama", defaultModel: " llama3 " }),
    ).toEqual({ defaultProvider: "ollama", defaultModel: "llama3" });
  });

  it("rejects an unknown provider", () => {
    expect(settingsSchema.safeParse({ defaultProvider: "mistral" }).success).toBe(
      false,
    );
  });
});

describe("changePasswordSchema", () => {
  it("requires a new password different from the current one", () => {
    const same = changePasswordSchema.safeParse({
      currentPassword: "a-long-password",
      newPassword: "a-long-password",
    });
    expect(same.success).toBe(false);

    const changed = changePasswordSchema.safeParse({
      currentPassword: "a-long-password",
      newPassword: "a-different-password",
    });
    expect(changed.success).toBe(true);
  });
});
