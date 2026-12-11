import { z } from "zod";
import { NODE_TYPES } from "@/lib/nodes/definitions";

/* ── Auth ────────────────────────────────────────────────────────────────── */

export const emailSchema = z
  .string()
  .trim()
  .min(3, "Enter your email address")
  .max(254, "Email is too long")
  .email("Enter a valid email address")
  .transform((value) => value.toLowerCase());

// Length over composition rules, per NIST SP 800-63B guidance.
export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(200, "Password is too long");

export const signUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Enter your name")
    .max(60, "Name is too long"),
  email: emailSchema,
  password: passwordSchema,
});

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(200),
});

/* ── Graph ───────────────────────────────────────────────────────────────── */

const positionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
});

export const graphNodeSchema = z.object({
  id: z.string().min(1).max(80),
  type: z.enum(NODE_TYPES as [string, ...string[]]),
  position: positionSchema,
  data: z.record(z.string(), z.unknown()).default({}),
});

export const graphEdgeSchema = z.object({
  id: z.string().min(1).max(80),
  source: z.string().min(1).max(80),
  sourceHandle: z.string().min(1).max(80),
  target: z.string().min(1).max(80),
  targetHandle: z.string().min(1).max(80),
});

export const graphSchema = z.object({
  version: z.literal(1).default(1),
  nodes: z.array(graphNodeSchema).max(150),
  edges: z.array(graphEdgeSchema).max(500),
});

export type GraphInput = z.infer<typeof graphSchema>;

/* ── Workflows ───────────────────────────────────────────────────────────── */

export const workflowNameSchema = z
  .string()
  .trim()
  .min(1, "Give the workflow a name")
  .max(120, "Name is too long");

export const createWorkflowSchema = z.object({
  name: workflowNameSchema.optional(),
  description: z.string().trim().max(500).optional(),
  graph: graphSchema.optional(),
});

export const updateWorkflowSchema = z
  .object({
    name: workflowNameSchema.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    graph: graphSchema.optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.description !== undefined ||
      value.graph !== undefined,
    { message: "Nothing to update" },
  );

/* ── Runs ────────────────────────────────────────────────────────────────── */

export const runRequestSchema = z.object({
  scope: z.enum(["FULL", "PARTIAL", "SINGLE"]).default("FULL"),
  nodeIds: z.array(z.string().min(1).max(80)).max(150).default([]),
});

/* ── Settings ────────────────────────────────────────────────────────────── */

export const settingsSchema = z.object({
  defaultProvider: z.enum(["auto", "gemini", "openai", "ollama"]),
  defaultModel: z.string().trim().max(120).nullable().optional(),
});

/* ── Account ─────────────────────────────────────────────────────────────── */

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(60, "Name is too long"),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(200),
    newPassword: passwordSchema,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "Choose a password you have not used here before",
    path: ["newPassword"],
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, "Confirm your password").max(200),
});
