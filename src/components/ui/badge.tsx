import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type RunStatus =
  | "PENDING"
  | "RUNNING"
  | "SUCCESS"
  | "FAILED"
  | "PARTIAL"
  | "CANCELLED";

const STYLES: Record<string, string> = {
  SUCCESS: "bg-brand-50 text-brand-800 ring-brand-600/20",
  FAILED: "bg-rose-50 text-rose-700 ring-rose-600/20",
  PARTIAL: "bg-amber-50 text-amber-700 ring-amber-600/20",
  RUNNING: "bg-sky-50 text-sky-700 ring-sky-600/20",
  PENDING: "bg-slate-100 text-slate-600 ring-slate-500/15",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-500/15",
  idle: "bg-slate-100 text-slate-600 ring-slate-500/15",
};

const DOTS: Record<string, string> = {
  SUCCESS: "bg-brand-500",
  FAILED: "bg-rose-500",
  PARTIAL: "bg-amber-500",
  RUNNING: "bg-sky-500 animate-pulse",
  PENDING: "bg-slate-400",
  CANCELLED: "bg-slate-400",
  idle: "bg-slate-400",
};

export function StatusBadge({
  status,
  className,
  showDot = true,
  label,
}: {
  status: RunStatus | string;
  className?: string;
  showDot?: boolean;
  label?: string;
}) {
  const key = status in STYLES ? status : "PENDING";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset",
        STYLES[key],
        className,
      )}
    >
      {showDot ? (
        <span className={cn("h-1.5 w-1.5 rounded-full", DOTS[key])} aria-hidden />
      ) : null}
      {label ?? formatStatus(status)}
    </span>
  );
}

export function formatStatus(status: string): string {
  switch (status) {
    case "SUCCESS":
      return "Succeeded";
    case "PARTIAL":
      return "Partial";
    case "FAILED":
      return "Failed";
    case "RUNNING":
      return "Running";
    case "CANCELLED":
      return "Cancelled";
    default:
      return "Queued";
  }
}

export function Badge({
  children,
  className,
  tone = "slate",
}: {
  children: ReactNode;
  className?: string;
  tone?: "slate" | "brand" | "amber" | "rose";
}) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    brand: "bg-brand-50 text-brand-800",
    amber: "bg-amber-50 text-amber-700",
    rose: "bg-rose-50 text-rose-700",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
