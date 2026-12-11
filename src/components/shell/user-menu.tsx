"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronsUpDown, LogOut, Settings, UserRound } from "lucide-react";
import { Dropdown, MenuItem, MenuSeparator } from "@/components/ui/dropdown";
import { toast } from "@/components/ui/toast";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).slice(0, 2);
  if (!parts.length) return "?";
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

export function UserMenu({ user }: { user: { name: string; email: string } }) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
      router.replace("/sign-in");
      router.refresh();
    } catch {
      toast.error("Could not sign out", "Check your connection and try again.");
      setSigningOut(false);
    }
  }

  return (
    <Dropdown
      align="start"
      trigger={(props) => (
        <button
          {...props}
          type="button"
          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-white/80"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-[11px] font-semibold text-white">
            {initials(user.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-medium text-ink-900">
              {user.name}
            </span>
            <span className="block truncate text-[11px] text-slate-500">
              {user.email}
            </span>
          </span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
        </button>
      )}
    >
      {(close) => (
        <>
          <div className="px-3 py-2">
            <p className="text-[13px] font-medium text-ink-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{user.email}</p>
          </div>
          <MenuSeparator />
          <MenuItem
            onClick={() => {
              close();
              router.push("/settings");
            }}
            icon={<Settings className="h-4 w-4" />}
          >
            Settings
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              router.push("/settings#profile");
            }}
            icon={<UserRound className="h-4 w-4" />}
          >
            Profile
          </MenuItem>
          <MenuSeparator />
          <MenuItem
            onClick={signOut}
            tone="danger"
            icon={<LogOut className="h-4 w-4" />}
          >
            {signingOut ? "Signing out…" : "Sign out"}
          </MenuItem>
        </>
      )}
    </Dropdown>
  );
}
