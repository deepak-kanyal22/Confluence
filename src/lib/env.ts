import "server-only";
import { randomBytes } from "node:crypto";

/**
 * Server-side configuration. Values are read lazily so a missing optional
 * variable never crashes an unrelated page, and so tests can change the
 * environment between imports.
 */

let devSecret: string | null = null;

export function authSecret(): string {
  const configured = process.env.AUTH_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "AUTH_SECRET is missing or shorter than 32 characters. Generate one with `openssl rand -base64 32`.",
    );
  }

  // Local development convenience: an ephemeral secret keeps the app usable
  // without setup, at the cost of invalidating sessions on restart.
  if (!devSecret) {
    devSecret = randomBytes(32).toString("base64");
    console.warn(
      "[confluence] AUTH_SECRET is not set; using an ephemeral development secret.",
    );
  }
  return devSecret;
}

export function appUrl(): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return process.env.NODE_ENV === "production"
    ? "http://localhost:3000"
    : "http://localhost:3000";
}

export function maxUploadBytes(): number {
  const mb = Number(process.env.MAX_UPLOAD_MB ?? "10");
  return (Number.isFinite(mb) && mb > 0 ? Math.min(mb, 25) : 10) * 1024 * 1024;
}

export type ProviderId = "gemini" | "openai" | "ollama";

export type ProviderConfig = {
  id: ProviderId;
  label: string;
  baseUrl: string;
  apiKey?: string;
  model: string;
  configured: boolean;
};

function geminiConfig(): ProviderConfig {
  const apiKey = process.env.GEMINI_API_KEY?.trim() || undefined;
  return {
    id: "gemini",
    label: "Google Gemini",
    baseUrl:
      process.env.GEMINI_BASE_URL?.trim() ||
      "https://generativelanguage.googleapis.com/v1beta",
    apiKey,
    model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite",
    configured: Boolean(apiKey),
  };
}

function openaiConfig(): ProviderConfig {
  const apiKey = process.env.OPENAI_API_KEY?.trim() || undefined;
  return {
    id: "openai",
    label: "OpenAI-compatible",
    baseUrl:
      (process.env.OPENAI_BASE_URL?.trim() ||
        "https://api.openai.com/v1").replace(/\/$/, ""),
    apiKey,
    model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
    configured: Boolean(apiKey),
  };
}

function ollamaConfig(): ProviderConfig {
  const baseUrl = process.env.OLLAMA_BASE_URL?.trim();
  return {
    id: "ollama",
    label: "Ollama",
    baseUrl: (baseUrl || "http://localhost:11434/v1").replace(/\/$/, ""),
    model: process.env.OLLAMA_MODEL?.trim() || "llama3.2",
    // Ollama needs no key; the operator opts in by setting the base URL.
    configured: Boolean(baseUrl),
  };
}

export function providerConfigs(): Record<ProviderId, ProviderConfig> {
  return {
    gemini: geminiConfig(),
    openai: openaiConfig(),
    ollama: ollamaConfig(),
  };
}

/** The provider a node should use when it asks for "auto". */
export function resolveProvider(
  requested: string | null | undefined,
): ProviderConfig | null {
  const configs = providerConfigs();
  if (requested && requested in configs) {
    const config = configs[requested as ProviderId];
    return config.configured ? config : null;
  }
  const mode = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (mode === "none" || mode === "disabled") return null;
  if (mode && mode in configs) {
    const config = configs[mode as ProviderId];
    return config.configured ? config : null;
  }
  return (
    [configs.gemini, configs.openai, configs.ollama].find(
      (config) => config.configured,
    ) ?? null
  );
}
