/** 412 -> "412 ms", 1240 -> "1.24 s", 65000 -> "1m 5s". */
export function formatDuration(ms: number | null | undefined): string {
  if (ms == null || Number.isNaN(ms)) return "—";
  if (ms < 1000) return `${Math.max(0, Math.round(ms))} ms`;
  if (ms < 60_000) {
    const s = ms / 1000;
    return `${s < 10 ? s.toFixed(2) : s.toFixed(1)} s`;
  }
  const minutes = Math.floor(ms / 60_000);
  const seconds = Math.round((ms % 60_000) / 1000);
  return `${minutes}m ${seconds}s`;
}

/** ISO timestamp -> short relative label ("2 min ago", "Yesterday"). */
export function relativeTime(iso: string | Date, now = Date.now()): string {
  const then = typeof iso === "string" ? new Date(iso).getTime() : iso.getTime();
  if (Number.isNaN(then)) return "unknown";

  const diff = Math.max(0, now - then);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < 45_000) return "just now";
  if (diff < hour) {
    const m = Math.round(diff / minute);
    return `${m} min ago`;
  }
  if (diff < day) {
    const h = Math.round(diff / hour);
    return `${h} hr${h === 1 ? "" : "s"} ago`;
  }
  if (diff < 7 * day) {
    const d = Math.round(diff / day);
    return d === 1 ? "yesterday" : `${d} days ago`;
  }
  return new Date(then).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: diff > 365 * day ? "numeric" : undefined,
  });
}

/** Byte count -> "1.4 MB". */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function truncate(value: string, max: number): string {
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}
