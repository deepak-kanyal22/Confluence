import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings/settings-view";
import { aiStatus } from "@/lib/ai/status";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/settings");

  const settings = await prisma.userSettings.findUnique({
    where: { userId: session.user.id },
    select: { defaultProvider: true, defaultModel: true },
  });

  return (
    <SettingsView
      user={{
        name: session.user.name,
        email: session.user.email,
        createdAt: session.user.createdAt.toISOString(),
      }}
      settings={{
        defaultProvider: settings?.defaultProvider ?? "auto",
        defaultModel: settings?.defaultModel ?? null,
      }}
      ai={aiStatus()}
    />
  );
}
