"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const IMAGE_URL =
  /^(data:image\/|https?:\/\/.*(images\.unsplash\.com|\.(png|jpe?g|webp|gif|avif)(\?|#|$))|\/api\/files\/)/i;

export function looksLikeImage(value: string): boolean {
  return IMAGE_URL.test(value.trim());
}

function CopyAction({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard access can be denied; the value stays selectable.
    }
  }

  return (
    <button
      type="button"
      onClick={() => void copy()}
      aria-label={copied ? "Copied" : "Copy value"}
      title={copied ? "Copied" : "Copy value"}
      className="absolute right-1 top-1 z-10 rounded-md border border-slate-200 bg-white/90 p-1 text-slate-400 shadow-sm backdrop-blur transition-colors hover:text-ink-800 focus-visible:text-ink-800"
    >
      {copied ? (
        <Check className="h-3 w-3 text-brand-600" aria-hidden />
      ) : (
        <Copy className="h-3 w-3" aria-hidden />
      )}
    </button>
  );
}

export function ResultValue({
  value,
  className,
  copyable = false,
}: {
  value: unknown;
  className?: string;
  copyable?: boolean;
}) {
  if (value === null || value === undefined) {
    return <p className={cn("text-xs italic text-slate-400", className)}>No value</p>;
  }

  if (typeof value === "string") {
    if (!value.trim()) {
      return <p className={cn("text-xs italic text-slate-400", className)}>Empty text</p>;
    }
    if (looksLikeImage(value)) {
      return (
        // Uploaded and remote images are already normalised; a plain img keeps
        // the canvas independent of Next image optimisation configuration.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={value}
          alt="Run output"
          loading="lazy"
          className={cn(
            "max-h-72 w-full rounded-lg border border-slate-200 bg-slate-50 object-contain",
            className,
          )}
        />
      );
    }
    const body = (
      <p
        className={cn(
          "whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-800",
          className,
        )}
      >
        {value}
      </p>
    );
    if (!copyable) return body;
    return (
      <div className="relative pr-7">
        <CopyAction value={value} />
        {body}
      </div>
    );
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return (
      <p className={cn("font-mono text-[13px] text-ink-800", className)}>
        {String(value)}
      </p>
    );
  }

  let text: string;
  try {
    text = JSON.stringify(value, null, 2);
  } catch {
    text = String(value);
  }
  const body = (
    <pre
      className={cn(
        "max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-ink-800",
        copyable && "pr-8",
        className,
      )}
    >
      {text}
    </pre>
  );
  if (!copyable) return body;
  return (
    <div className="relative">
      <CopyAction value={text} />
      {body}
    </div>
  );
}
