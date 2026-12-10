import { chat, ProviderUnavailableError } from "@/lib/ai/chat";
import type { NodeExecutor } from "@/lib/engine/types";
import { resolveProvider } from "@/lib/env";
import { asNumber, asString, asStringArray } from "@/lib/domain";

const first = (values: unknown[] | undefined): string | undefined => {
  const value = values?.[0];
  return typeof value === "string" && value.trim() ? value : undefined;
};

/**
 * Call a language model. The node-level provider wins; otherwise the server's
 * AI_PROVIDER order is used. Missing credentials fail with an actionable
 * message instead of a generic 500.
 */
export const llmExecutor: NodeExecutor = async ({
  node,
  inputs,
  userId,
  signal,
  aiDefaults,
}) => {
  const requested = asString(node.data.provider, "auto");
  const choice =
    requested === "auto" && aiDefaults?.provider
      ? aiDefaults.provider
      : requested;
  const provider = resolveProvider(choice);
  if (!provider) {
    throw new ProviderUnavailableError(
      choice === "auto" || choice === "none"
        ? "No AI provider is configured. Add GEMINI_API_KEY, OPENAI_API_KEY, or OLLAMA_BASE_URL to .env.local, then restart the server."
        : `${choice} is not configured. Add its credentials to .env.local, then restart the server.`,
    );
  }

  const prompt = first(inputs.prompt) ?? asString(node.data.prompt).trim();
  if (!prompt) throw new Error("The LLM node needs a prompt");

  const system = first(inputs.system) ?? asString(node.data.systemPrompt).trim();
  const images = [
    ...(inputs.images ?? []),
    ...asStringArray(node.data.images),
  ].filter((value): value is string => typeof value === "string" && Boolean(value));

  const response = await chat({
    provider,
    model:
      asString(node.data.model).trim() ||
      (aiDefaults?.provider === choice ? aiDefaults?.model : null) ||
      provider.model,
    system: system || undefined,
    prompt,
    images,
    temperature: asNumber(node.data.temperature, 0.7),
    maxTokens: asNumber(node.data.maxTokens, 1024),
    userId,
    signal,
  });

  return {
    response: response.text,
    provider: response.provider,
    model: response.model,
  };
};
