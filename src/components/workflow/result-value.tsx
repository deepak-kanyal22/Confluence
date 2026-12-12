import { cn } from "@/lib/utils/cn";

const IMAGE_URL =
  /^(data:image\/|https?:\/\/.*(images\.unsplash\.com|\.(png|jpe?g|webp|gif|avif)(\?|#|$))|\/api\/files\/)/i;

export function looksLikeImage(value: string): boolean {
  return IMAGE_URL.test(value.trim());
}

export function ResultValue({
  value,
  className,
}: {
  value: unknown;
  className?: string;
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
    return (
      <p
        className={cn(
          "whitespace-pre-wrap break-words text-[13px] leading-relaxed text-ink-800",
          className,
        )}
      >
        {value}
      </p>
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
  return (
    <pre
      className={cn(
        "max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-2 font-mono text-[11px] leading-relaxed text-ink-800",
        className,
      )}
    >
      {text}
    </pre>
  );
}
