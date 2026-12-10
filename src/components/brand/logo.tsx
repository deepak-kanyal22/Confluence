import type { SVGProps } from "react";

/**
 * Confluence mark: two currents entering from the left and merging into one
 * stream on the right. Drawn on a 32px grid so it stays crisp at favicon size.
 */
export function LogoMark({
  className,
  ...props
}: SVGProps<SVGSVGElement> & { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      role="img"
      aria-label="Confluence"
      className={className}
      {...props}
    >
      <defs>
        <linearGradient id="confluence-bg" x1="0" y1="0" x2="32" y2="32">
          <stop offset="0" stopColor="#0d9488" />
          <stop offset="1" stopColor="#115e59" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#confluence-bg)" />
      <path
        d="M8 10.5c4.2 0 5.6 2.6 8 5.5s3.8 5.5 8 5.5"
        fill="none"
        stroke="white"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M8 21.5c4.2 0 5.6-2.6 8-5.5s3.8-5.5 8-5.5"
        fill="none"
        stroke="white"
        strokeOpacity="0.55"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="23.6" cy="16" r="2.2" fill="white" />
    </svg>
  );
}

export function Logo({
  className,
  showWordmark = true,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className ?? ""}`}>
      <LogoMark className="h-7 w-7 shrink-0" />
      {showWordmark ? (
        <span className="text-[15px] font-semibold tracking-tight text-ink-900">
          Confluence
        </span>
      ) : null}
    </span>
  );
}
