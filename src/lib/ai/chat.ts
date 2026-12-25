import "server-only";
import type { ProviderConfig } from "@/lib/env";
import { imageToDataUrl } from "@/lib/uploads";
import { redactSecrets } from "@/lib/ai/redact";

export class ProviderUnavailableError extends Error {}

export type ChatRequest = {
  provider: ProviderConfig;
  model?: string;
  system?: string;
  prompt: string;
  images?: string[];
  temperature?: number;
  maxTokens?: number;
  userId: string;
  signal?: AbortSignal;
};

export type ChatResponse = {
  text: string;
  provider: string;
  model: string;
  usedImages: number;
};

const REQUEST_TIMEOUT_MS = 90_000;

async function errorMessage(
  response: Response,
  secrets: Array<string | null | undefined>,
): Promise<string> {
  const raw = await response.text().catch(() => "");
  if (!raw) return `HTTP ${response.status}`;
  let message: string | undefined;
  try {
    const parsed = JSON.parse(raw) as {
      error?: { message?: string } | string;
      message?: string;
    };
    message =
      typeof parsed.error === "string"
        ? parsed.error
        : (parsed.error?.message ?? parsed.message);
  } catch {
    // Not JSON — fall through to the raw body.
  }
  const text = message ? `${response.status}: ${message.slice(0, 300)}` : `${response.status}: ${raw.slice(0, 300)}`;
  return redactSecrets(text, secrets);
}

function clampTemperature(value: number | undefined): number {
  if (value === undefined || Number.isNaN(value)) return 0.7;
  return Math.min(2, Math.max(0, value));
}

function clampTokens(value: number | undefined): number {
  if (value === undefined || Number.isNaN(value)) return 1024;
  return Math.min(8192, Math.max(1, Math.round(value)));
}

/**
 * Send one prompt (plus optional images) to the configured provider and return
 * plain text. Supports Gemini's native API and any OpenAI-compatible endpoint,
 * including Ollama.
 */
export async function chat(request: ChatRequest): Promise<ChatResponse> {
  const { provider } = request;
  if (!provider.configured) {
    throw new ProviderUnavailableError(
      `${provider.label} is not configured. Add its credentials to .env.local and restart the server.`,
    );
  }

  const model = request.model?.trim() || provider.model;
  const prompt = request.prompt.trim();
  if (!prompt) throw new Error("Prompt is required");

  const imageUrls = (request.images ?? []).filter(Boolean).slice(0, 8);
  const temperature = clampTemperature(request.temperature);
  const maxTokens = clampTokens(request.maxTokens);

  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = request.signal
    ? AbortSignal.any([request.signal, timeout])
    : timeout;

  if (provider.id === "gemini") {
    return geminiGenerate({
      provider,
      model,
      prompt,
      system: request.system,
      imageUrls,
      temperature,
      maxTokens,
      userId: request.userId,
      signal,
    });
  }

  return openAiGenerate({
    provider,
    model,
    prompt,
    system: request.system,
    imageUrls,
    temperature,
    maxTokens,
    userId: request.userId,
    signal,
  });
}

async function geminiGenerate(input: {
  provider: ProviderConfig;
  model: string;
  prompt: string;
  system?: string;
  imageUrls: string[];
  temperature: number;
  maxTokens: number;
  userId: string;
  signal: AbortSignal;
}): Promise<ChatResponse> {
  const parts: Array<Record<string, unknown>> = [{ text: input.prompt }];
  for (const reference of input.imageUrls) {
    const dataUrl = await imageToDataUrl(reference, input.userId);
    const match = dataUrl.match(/^data:([^;]+);base64,(.*)$/);
    if (!match) continue;
    parts.push({
      inlineData: { mimeType: match[1], data: match[2] },
    });
  }

  const response = await fetch(
    `${input.provider.baseUrl}/models/${encodeURIComponent(input.model)}:generateContent`,
    {
      method: "POST",
      signal: input.signal,
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": input.provider.apiKey ?? "",
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts }],
        ...(input.system?.trim()
          ? { systemInstruction: { parts: [{ text: input.system.trim() }] } }
          : {}),
        generationConfig: {
          temperature: input.temperature,
          maxOutputTokens: input.maxTokens,
        },
      }),
    },
  );

  if (!response.ok) {
    throw new Error(
      `Gemini request failed — ${await errorMessage(response, [input.provider.apiKey])}`,
    );
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
    promptFeedback?: { blockReason?: string };
  };

  const text = (data.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    const reason =
      data.promptFeedback?.blockReason ??
      data.candidates?.[0]?.finishReason ??
      "no candidates returned";
    throw new Error(`Gemini returned no text (${reason})`);
  }

  return {
    text,
    provider: "gemini",
    model: input.model,
    usedImages: input.imageUrls.length,
  };
}

async function openAiGenerate(input: {
  provider: ProviderConfig;
  model: string;
  prompt: string;
  system?: string;
  imageUrls: string[];
  temperature: number;
  maxTokens: number;
  userId: string;
  signal: AbortSignal;
}): Promise<ChatResponse> {
  const content: Array<Record<string, unknown>> = [
    { type: "text", text: input.prompt },
  ];
  for (const reference of input.imageUrls) {
    content.push({
      type: "image_url",
      image_url: { url: await imageToDataUrl(reference, input.userId) },
    });
  }

  const messages: Array<Record<string, unknown>> = [];
  if (input.system?.trim()) {
    messages.push({ role: "system", content: input.system.trim() });
  }
  messages.push({
    role: "user",
    content: input.imageUrls.length ? content : input.prompt,
  });

  const response = await fetch(`${input.provider.baseUrl}/chat/completions`, {
    method: "POST",
    signal: input.signal,
    headers: {
      "content-type": "application/json",
      ...(input.provider.apiKey
        ? { authorization: `Bearer ${input.provider.apiKey}` }
        : {}),
    },
    body: JSON.stringify({
      model: input.model,
      messages,
      temperature: input.temperature,
      max_tokens: input.maxTokens,
    }),
  });

  if (!response.ok) {
    throw new Error(
      `${input.provider.label} request failed — ${await errorMessage(response, [input.provider.apiKey])}`,
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{
      message?: {
        content?: string | Array<{ type?: string; text?: string }>;
      };
      finish_reason?: string;
    }>;
  };

  const raw = data.choices?.[0]?.message?.content;
  const text = (
    typeof raw === "string"
      ? raw
      : (raw ?? [])
          .map((part) => part.text ?? "")
          .join("")
  ).trim();

  if (!text) {
    throw new Error(
      `${input.provider.label} returned no text (${data.choices?.[0]?.finish_reason ?? "empty response"})`,
    );
  }

  return {
    text,
    provider: input.provider.id,
    model: input.model,
    usedImages: input.imageUrls.length,
  };
}
