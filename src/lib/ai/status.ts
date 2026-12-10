import "server-only";
import { providerConfigs, resolveProvider } from "@/lib/env";

export type ProviderStatus = {
  id: string;
  label: string;
  model: string;
  configured: boolean;
};

export type AiStatus = {
  available: boolean;
  activeProvider: string | null;
  mode: string;
  providers: ProviderStatus[];
};

/** Configured providers and the one "auto" would choose. No credentials leak. */
export function aiStatus(): AiStatus {
  const configs = providerConfigs();
  const active = resolveProvider(null);
  return {
    available: Boolean(active),
    activeProvider: active?.id ?? null,
    mode: (process.env.AI_PROVIDER ?? "auto").toLowerCase(),
    providers: Object.values(configs).map((config) => ({
      id: config.id,
      label: config.label,
      model: config.model,
      configured: config.configured,
    })),
  };
}
