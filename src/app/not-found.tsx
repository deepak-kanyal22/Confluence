import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";
import { Logo } from "@/components/brand/logo";

export default function NotFound() {
  return (
    <main
      id="main"
      className="dot-grid flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center"
    >
      <Link href="/" aria-label="Confluence home">
        <Logo />
      </Link>
      <div className="mt-10 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-brand-700 shadow-sm">
        <Compass className="h-6 w-6" aria-hidden />
      </div>
      <p className="mt-5 font-mono text-[11px] uppercase tracking-[0.2em] text-slate-400">
        404
      </p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-950">
        This page is off the map
      </h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-500">
        The workflow, run, or page you are looking for does not exist or is not
        available to this account.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/dashboard"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-700 px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-brand-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to workflows
        </Link>
        <Link
          href="/"
          className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-4 text-[13px] font-medium text-ink-800 shadow-sm transition-colors hover:bg-slate-50"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
