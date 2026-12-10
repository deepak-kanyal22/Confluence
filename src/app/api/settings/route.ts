import { authenticate, fail, guardMutation, ok, readJson, serverError } from "@/lib/api";
import { prisma } from "@/lib/db";
import { providerConfigs, resolveProvider } from "@/lib/env";
import { settingsSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: auth.user.id },
      update: {},
      create: { userId: auth.user.id },
      select: { defaultProvider: true, defaultModel: true },
    });
    return ok({ settings });
  } catch (error) {
    return serverError(error, "read settings");
  }
}

export async function PATCH(request: Request) {
  const auth = await authenticate();
  if (!auth.ok) return auth.response;
  const blocked = guardMutation(request);
  if (blocked) return blocked;

  const body = await readJson(request);
  if (!body.ok) return body.response;

  const parsed = settingsSchema.safeParse(body.value);
  if (!parsed.success) {
    return fail(422, "Invalid settings", parsed.error.flatten());
  }

  try {
    const settings = await prisma.userSettings.upsert({
      where: { userId: auth.user.id },
      update: {
        defaultProvider: parsed.data.defaultProvider,
        defaultModel: parsed.data.defaultModel?.trim() || null,
      },
      create: {
        userId: auth.user.id,
        defaultProvider: parsed.data.defaultProvider,
        defaultModel: parsed.data.defaultModel?.trim() || null,
      },
      select: { defaultProvider: true, defaultModel: true },
    });

    const configs = providerConfigs();
    const active = resolveProvider(null);
    return ok({
      settings,
      activeProvider: active?.id ?? null,
      providers: Object.values(configs).map((config) => ({
        id: config.id,
        label: config.label,
        configured: config.configured,
      })),
    });
  } catch (error) {
    return serverError(error, "update settings");
  }
}
