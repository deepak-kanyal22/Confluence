import { authenticate, ok } from "@/lib/api";
import { providerConfigs, resolveProvider } from "@/lib/env";

export const dynamic = "force-dynamic";

// Reports which providers are configured without exposing any credentials.
export async function GET() {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  const configs = providerConfigs();
  const active = resolveProvider(null);

  return ok({
    available: Boolean(active),
    activeProvider: active?.id ?? null,
    mode: (process.env.AI_PROVIDER ?? "auto").toLowerCase(),
    providers: Object.values(configs).map((config) => ({
      id: config.id,
      label: config.label,
      model: config.model,
      configured: config.configured,
    })),
  });
}
