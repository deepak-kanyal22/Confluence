"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  HardDrive,
  Image as ImageIcon,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  UserRound,
} from "lucide-react";
import type { AiStatus } from "@/lib/ai/status";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Select } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { formatBytes } from "@/lib/utils/format";
import { cn } from "@/lib/utils/cn";

type Settings = {
  defaultProvider: string;
  defaultModel: string | null;
};

type StorageItem = {
  id: string;
  url: string;
  width: number | null;
  height: number | null;
  size: number;
};

type Props = {
  user: { name: string; email: string; createdAt: string };
  settings: Settings;
  ai: AiStatus;
  storage: {
    count: number;
    bytes: number;
    recent: StorageItem[];
  };
  maxUploadMb: number;
};

const PROVIDERS = [
  { value: "auto", label: "Auto — first configured provider" },
  { value: "gemini", label: "Google Gemini" },
  { value: "openai", label: "OpenAI-compatible" },
  { value: "ollama", label: "Ollama (local)" },
];

const ENV_HINTS: Array<{ key: string; hint: string }> = [
  { key: "GEMINI_API_KEY", hint: "Google AI Studio key" },
  { key: "OPENAI_API_KEY", hint: "Any OpenAI-compatible endpoint" },
  { key: "OLLAMA_BASE_URL", hint: "e.g. http://localhost:11434/v1" },
];

async function request<T>(
  url: string,
  init: RequestInit,
): Promise<T> {
  const response = await fetch(url, init);
  const data = (await response.json().catch(() => ({}))) as {
    error?: string;
    details?: unknown;
  } & T;
  if (!response.ok) {
    let message = data.error ?? `Request failed (${response.status})`;
    const details = data.details as
      | { fieldErrors?: Record<string, string[]>; formErrors?: string[] }
      | undefined;
    const firstField = details?.fieldErrors
      ? Object.values(details.fieldErrors).flat()[0]
      : undefined;
    const firstForm = details?.formErrors?.[0];
    if (firstField || firstForm) message = firstField ?? firstForm ?? message;
    throw new Error(message);
  }
  return data;
}

function Section({
  id,
  icon,
  title,
  description,
  children,
  tone = "default",
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  children: React.ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <section
      id={id}
      className={cn(
        "scroll-mt-24 rounded-2xl border bg-white p-5 shadow-sm sm:p-6",
        tone === "danger" ? "border-rose-200" : "border-slate-200",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
            tone === "danger"
              ? "bg-rose-50 text-rose-600"
              : "bg-brand-50 text-brand-700",
          )}
        >
          {icon}
        </span>
        <div>
          <h2
            className={cn(
              "text-sm font-semibold",
              tone === "danger" ? "text-rose-800" : "text-ink-900",
            )}
          >
            {title}
          </h2>
          <p className="mt-0.5 max-w-xl text-[12px] leading-relaxed text-slate-500">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function SettingsView({
  user,
  settings,
  ai: initialAi,
  storage,
  maxUploadMb,
}: Props) {
  const router = useRouter();

  const [name, setName] = useState(user.name);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  const [provider, setProvider] = useState(settings.defaultProvider);
  const [model, setModel] = useState(settings.defaultModel ?? "");
  const [savingAi, setSavingAi] = useState(false);
  const [ai, setAi] = useState(initialAi);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      await request<{ user: { name: string } }>("/api/account", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      toast.success("Profile updated");
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not update your profile",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword !== confirmPassword) {
      setPasswordError("The new passwords do not match");
      return;
    }
    if (savingPassword) return;
    setSavingPassword(true);
    try {
      await request<{ ok: true }>("/api/account/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success(
        "Password changed",
        "Other devices have been signed out.",
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not change password";
      setPasswordError(message);
      toast.error("Could not change your password", message);
    } finally {
      setSavingPassword(false);
    }
  }

  async function saveAi(event: React.FormEvent) {
    event.preventDefault();
    if (savingAi) return;
    setSavingAi(true);
    try {
      await request("/api/settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          defaultProvider: provider,
          defaultModel: model.trim() || null,
        }),
      });
      const status = await request<AiStatus>("/api/ai/status", { method: "GET" });
      setAi(status);
      toast.success(
        "AI defaults saved",
        status.available
          ? "New runs will use these defaults when a node is set to auto."
          : "No provider credentials are configured yet.",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not save AI defaults",
        error instanceof Error ? error.message : undefined,
      );
    } finally {
      setSavingAi(false);
    }
  }

  async function deleteAccount(event: React.FormEvent) {
    event.preventDefault();
    if (deleting) return;
    setDeleting(true);
    try {
      await request<{ ok: true }>("/api/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: deletePassword }),
      });
      toast.success("Account deleted");
      router.push("/");
      router.refresh();
    } catch (error) {
      toast.error(
        "Could not delete your account",
        error instanceof Error ? error.message : undefined,
      );
      setDeleting(false);
    }
  }

  const active = ai.providers.find((item) => item.id === ai.activeProvider);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-950">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your account, password, and default AI provider.
        </p>
      </div>

      <div className="mt-6 space-y-4">
        <Section
          id="profile"
          icon={<UserRound className="h-4 w-4" />}
          title="Profile"
          description="Your name appears in the app and on workflow attribution."
        >
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="profile-name">
                <Input
                  id="profile-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  minLength={2}
                  maxLength={60}
                  required
                />
              </Field>
              <Field
                label="Email"
                htmlFor="profile-email"
                hint="Used to sign in"
              >
                <Input
                  id="profile-email"
                  value={user.email}
                  readOnly
                  disabled
                  className="bg-slate-50 text-slate-500"
                />
              </Field>
            </div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-[11px] text-slate-400">
                Member since{" "}
                {new Date(user.createdAt).toLocaleDateString(undefined, {
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
              <Button
                type="submit"
                size="sm"
                loading={savingProfile}
                disabled={name.trim() === user.name || name.trim().length < 2}
              >
                Save profile
              </Button>
            </div>
          </form>
        </Section>

        <Section
          id="password"
          icon={<KeyRound className="h-4 w-4" />}
          title="Password"
          description="Use at least 10 characters. Changing it signs out every other device."
        >
          <form onSubmit={savePassword} className="space-y-4">
            <Field label="Current password" htmlFor="current-password">
              <Input
                id="current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" htmlFor="new-password">
                <Input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={200}
                  required
                />
              </Field>
              <Field label="Confirm new password" htmlFor="confirm-password">
                <Input
                  id="confirm-password"
                  type="password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={10}
                  maxLength={200}
                  required
                />
              </Field>
            </div>
            {passwordError ? (
              <p
                role="alert"
                className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700"
              >
                {passwordError}
              </p>
            ) : null}
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                loading={savingPassword}
                disabled={
                  !currentPassword ||
                  newPassword.length < 10 ||
                  confirmPassword.length < 10
                }
              >
                Change password
              </Button>
            </div>
          </form>
        </Section>

        <Section
          id="ai"
          icon={<Sparkles className="h-4 w-4" />}
          title="AI provider"
          description="Keys stay on the server and are read from environment variables. The provider you pick here is used when a node is set to auto."
        >
          <div className="mb-5 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-2 w-2 rounded-full",
                    ai.available ? "bg-brand-500" : "bg-amber-400",
                  )}
                />
                <span className="text-[12px] font-medium text-ink-800">
                  {ai.available
                    ? `${active?.label ?? "Provider"} ready`
                    : "No provider configured"}
                </span>
              </div>
              <Badge tone={ai.available ? "brand" : "amber"}>
                {ai.available ? "AI available" : "Offline mode"}
              </Badge>
            </div>
            <ul className="mt-3 space-y-1.5">
              {ai.providers.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 text-[11px]"
                >
                  <span className="flex items-center gap-1.5 text-slate-600">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 rounded-full",
                        item.configured ? "bg-brand-500" : "bg-slate-300",
                      )}
                    />
                    {item.label}
                    {ai.activeProvider === item.id ? (
                      <Badge tone="brand">Active</Badge>
                    ) : null}
                  </span>
                  <span className="truncate font-mono text-[10px] text-slate-400">
                    {item.configured ? item.model : "not configured"}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={saveAi} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Default provider" htmlFor="ai-provider">
                <Select
                  id="ai-provider"
                  value={provider}
                  onChange={(event) => setProvider(event.target.value)}
                >
                  {PROVIDERS.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label="Default model"
                htmlFor="ai-model"
                hint="Optional"
              >
                <Input
                  id="ai-model"
                  value={model}
                  onChange={(event) => setModel(event.target.value)}
                  placeholder="Provider default"
                  maxLength={120}
                  className="font-mono text-xs"
                />
              </Field>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" loading={savingAi}>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                Save defaults
              </Button>
            </div>
          </form>

          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Server configuration
            </p>
            <ul className="mt-2 space-y-1.5">
              {ENV_HINTS.map((item) => (
                <li
                  key={item.key}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5"
                >
                  <code className="font-mono text-[10px] text-ink-700">
                    {item.key}
                  </code>
                  <span className="text-[10px] text-slate-400">{item.hint}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
              Add one of these to{" "}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px]">
                .env.local
              </code>{" "}
              and restart the server. Without a provider, image, template, and
              response nodes still run; LLM nodes fail with a clear message.
            </p>
          </div>
        </Section>

        <Section
          id="storage"
          icon={<HardDrive className="h-4 w-4" />}
          title="Image storage"
          description="Uploads are private to your account, re-encoded as WebP, and counted here. Removing a workflow does not delete its generated images."
        >
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2.5">
            <span className="text-[12px] text-slate-600">
              <strong className="font-semibold text-ink-900">
                {storage.count}
              </strong>{" "}
              image{storage.count === 1 ? "" : "s"}
            </span>
            <span className="text-[12px] text-slate-600">
              <strong className="font-semibold text-ink-900">
                {formatBytes(storage.bytes)}
              </strong>{" "}
              on disk
            </span>
            <span className="ml-auto text-[10px] text-slate-400">
              Limit per upload: {maxUploadMb} MB
            </span>
          </div>

          {storage.recent.length ? (
            <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-8">
              {storage.recent.map((item) => (
                <li key={item.id}>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    title={
                      item.width && item.height
                        ? `${item.width} × ${item.height}px · ${formatBytes(item.size)}`
                        : formatBytes(item.size)
                    }
                    className="group block overflow-hidden rounded-lg border border-slate-200 bg-slate-50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.url}
                      alt="Recent upload"
                      loading="lazy"
                      className="aspect-square w-full object-cover transition-transform group-hover:scale-105"
                    />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 flex items-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-4 text-[11px] text-slate-400">
              <ImageIcon className="h-4 w-4" aria-hidden />
              No uploads yet. Add an image field to a workflow to store one.
            </p>
          )}

          <p className="mt-3 text-[10px] leading-relaxed text-slate-400">
            Set MAX_UPLOAD_MB on the server to change the per-file limit.
            Account deletion removes every stored image.
          </p>
        </Section>

        <Section
          id="danger"
          icon={<Trash2 className="h-4 w-4" />}
          title="Delete account"
          description="Permanently removes your workflows, runs, uploads, and sessions. This cannot be undone."
          tone="danger"
        >
          <div className="flex flex-col gap-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[11px] leading-relaxed text-rose-700">
              Export any workflow JSON you want to keep before deleting your
              account.
            </p>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
              className="shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Delete account
            </Button>
          </div>
        </Section>
      </div>

      <p className="mt-6 flex items-center justify-center gap-1.5 text-[10px] text-slate-400">
        <ShieldCheck className="h-3 w-3" aria-hidden />
        Sessions are database-backed and passwords are hashed with scrypt.
      </p>

      <Dialog
        open={deleteOpen}
        onClose={() => {
          if (!deleting) {
            setDeleteOpen(false);
            setDeletePassword("");
          }
        }}
        title="Delete your account?"
        description="Every workflow, run, and uploaded image will be removed. This cannot be undone."
        size="sm"
      >
        <form onSubmit={deleteAccount} className="space-y-4 pb-2">
          <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-2.5">
            <TriangleAlert
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
              aria-hidden
            />
            <p className="text-[11px] leading-relaxed text-rose-700">
              You will be signed out immediately. There is no recovery window.
            </p>
          </div>
          <Field label="Confirm your password" htmlFor="delete-password">
            <Input
              id="delete-password"
              type="password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </Field>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => {
                setDeleteOpen(false);
                setDeletePassword("");
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              size="sm"
              loading={deleting}
              disabled={!deletePassword}
            >
              Delete permanently
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
