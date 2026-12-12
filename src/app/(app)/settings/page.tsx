import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsView } from "@/components/settings/settings-view";
import { aiStatus } from "@/lib/ai/status";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { maxUploadBytes } from "@/lib/env";

export const metadata: Metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) redirect("/sign-in?next=/settings");

  const [settings, uploads, totals] = await Promise.all([
    prisma.userSettings.findUnique({
      where: { userId: session.user.id },
      select: { defaultProvider: true, defaultModel: true },
    }),
    prisma.upload.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        filename: true,
        width: true,
        height: true,
        size: true,
      },
    }),
    prisma.upload.aggregate({
      where: { userId: session.user.id },
      _count: true,
      _sum: { size: true },
    }),
  ]);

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
      maxUploadMb={Math.round(maxUploadBytes() / (1024 * 1024))}
      storage={{
        count: totals._count,
        bytes: totals._sum.size ?? 0,
        recent: uploads.map((upload) => ({
          id: upload.id,
          url: `/api/files/${upload.filename}`,
          width: upload.width,
          height: upload.height,
          size: upload.size,
        })),
      }}
    />
  );
}
