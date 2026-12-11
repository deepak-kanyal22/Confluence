import Link from "next/link";
import {
  ArrowRight,
  Bot,
  Braces,
  Crop,
  GitBranch,
  Layers,
  LockKeyhole,
  Play,
  ScanSearch,
  Sparkles,
  Waypoints,
  Workflow,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { getSession } from "@/lib/auth/session";

const FEATURES: Array<{
  icon: LucideIcon;
  title: string;
  body: string;
}> = [
  {
    icon: Waypoints,
    title: "A canvas that thinks in graphs",
    body: "Typed ports, cycle detection and automatic layout keep deep pipelines readable. Branches simply run in parallel.",
  },
  {
    icon: Zap,
    title: "Live, concurrent execution",
    body: "Every node starts the moment its upstreams finish. Progress streams to the canvas over Server-Sent Events.",
  },
  {
    icon: Crop,
    title: "Image tools included",
    body: "Upload, normalise and crop images locally with sharp. No external processing service, no uploads leaving your machine.",
  },
  {
    icon: Bot,
    title: "Bring your own model",
    body: "Google Gemini, any OpenAI-compatible endpoint, or a local Ollama model. Pick per node, or let auto mode choose.",
  },
  {
    icon: ScanSearch,
    title: "Inspect every run",
    body: "Inputs, outputs, errors and timings are persisted per node. Re-run a single step with inputs from the last success.",
  },
  {
    icon: LockKeyhole,
    title: "Private by default",
    body: "Email and password auth, database sessions, and SQLite on your own disk. No telemetry, no third-party accounts.",
  },
];

const NODES: Array<{
  icon: LucideIcon;
  name: string;
  body: string;
  tone: string;
}> = [
  {
    icon: Layers,
    name: "Inputs",
    body: "Declare the text and image values a run starts from.",
    tone: "bg-brand-50 text-brand-700 ring-brand-600/15",
  },
  {
    icon: Braces,
    name: "Template",
    body: "Compose prompts from connected values with {{variables}}.",
    tone: "bg-amber-50 text-amber-700 ring-amber-600/15",
  },
  {
    icon: Crop,
    name: "Crop image",
    body: "Frame a region by percentage and re-encode it locally.",
    tone: "bg-sky-50 text-sky-700 ring-sky-600/15",
  },
  {
    icon: Bot,
    name: "LLM",
    body: "Send prompts and images to the model of your choice.",
    tone: "bg-violet-50 text-violet-700 ring-violet-600/15",
  },
  {
    icon: GitBranch,
    name: "Response",
    body: "Collect the result you want to read at the end of a run.",
    tone: "bg-rose-50 text-rose-700 ring-rose-600/15",
  },
];

const STEPS = [
  {
    number: "01",
    title: "Describe your inputs",
    body: "Drop an Inputs node and add text fields or image uploads. These become the handles you wire from.",
  },
  {
    number: "02",
    title: "Connect the steps",
    body: "Add templates, crops and models. Ports only accept compatible types, and loops are rejected before they happen.",
  },
  {
    number: "03",
    title: "Run and inspect",
    body: "Press run and watch each node light up. Every output is stored, so you can compare runs and debug precisely.",
  },
];

function PreviewNode({
  title,
  subtitle,
  accent,
  children,
  badge,
  className,
}: {
  title: string;
  subtitle: string;
  accent: string;
  children?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`w-[210px] rounded-xl border border-slate-200 bg-white p-3 shadow-node ${className ?? ""}`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-md ${accent}`}
        >
          <Workflow className="h-3.5 w-3.5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-ink-900">
            {title}
          </p>
          <p className="truncate text-[10px] text-slate-400">{subtitle}</p>
        </div>
        {badge}
      </div>
      {children ? <div className="mt-2.5">{children}</div> : null}
    </div>
  );
}

function Connector() {
  return (
    <div className="hidden shrink-0 items-center text-slate-300 sm:flex" aria-hidden>
      <span className="h-px w-6 bg-slate-300" />
      <ArrowRight className="h-3.5 w-3.5" />
    </div>
  );
}

export default async function LandingPage() {
  const session = await getSession();

  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-5">
          <Link href="/" aria-label="Confluence home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-7 text-[13px] font-medium text-slate-600 md:flex">
            <a href="#features" className="transition-colors hover:text-ink-900">
              Features
            </a>
            <a href="#nodes" className="transition-colors hover:text-ink-900">
              Node library
            </a>
            <a href="#how" className="transition-colors hover:text-ink-900">
              How it works
            </a>
            <a href="#providers" className="transition-colors hover:text-ink-900">
              Providers
            </a>
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-700 px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-brand-800"
              >
                Open dashboard
                <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="hidden h-9 items-center rounded-lg px-3 text-[13px] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-ink-900 sm:inline-flex"
                >
                  Sign in
                </Link>
                <Link
                  href="/sign-up"
                  className="inline-flex h-9 items-center gap-2 rounded-lg bg-brand-700 px-4 text-[13px] font-medium text-white shadow-sm transition-colors hover:bg-brand-800"
                >
                  Start building
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main id="main" className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(60%_60%_at_50%_0%,var(--color-brand-50),transparent)]"
          />
          <div className="relative mx-auto grid w-full max-w-6xl gap-14 px-5 pb-20 pt-16 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:pb-28">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-brand-600/20 bg-brand-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-brand-800">
                <Sparkles className="h-3.5 w-3.5" aria-hidden />
                Local-first · Self-hosted
              </span>
              <h1 className="mt-5 text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-ink-950 sm:text-5xl lg:text-[3.4rem]">
                Build AI workflows you can actually see.
              </h1>
              <p className="mt-5 max-w-xl text-balance text-base leading-relaxed text-slate-600 sm:text-lg">
                Confluence is a visual studio for AI and image pipelines. Wire
                typed nodes on a canvas, run them concurrently, and inspect
                every intermediate result — all on your own machine.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href={session ? "/dashboard" : "/sign-up"}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-brand-700 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-800"
                >
                  {session ? "Open your workspace" : "Create a free account"}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <a
                  href="#how"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-medium text-ink-800 shadow-sm transition-colors hover:bg-slate-50"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden />
                  See how it works
                </a>
              </div>
              <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-slate-200 pt-6 text-left">
                {[
                  ["5", "typed node types"],
                  ["0", "external services required"],
                  ["100%", "of runs stored locally"],
                ].map(([value, label]) => (
                  <div key={label}>
                    <dt className="text-xl font-semibold text-ink-900">
                      {value}
                    </dt>
                    <dd className="mt-0.5 text-[11px] leading-snug text-slate-500">
                      {label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Canvas preview */}
            <div className="relative">
              <div className="dot-grid rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-panel sm:p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-1.5" aria-hidden>
                    <span className="h-2.5 w-2.5 rounded-full bg-rose-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-300" />
                    <span className="h-2.5 w-2.5 rounded-full bg-brand-300" />
                  </div>
                  <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                    product-post · draft
                  </span>
                </div>

                <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-start">
                  <PreviewNode
                    title="Inputs"
                    subtitle="2 fields"
                    accent="bg-brand-50 text-brand-700"
                  >
                    <div className="space-y-1.5">
                      <div className="rounded-md bg-slate-50 px-2 py-1.5 text-[10px] text-slate-500 ring-1 ring-slate-200/70">
                        Wireless headphones with ANC
                      </div>
                      <div className="flex items-center gap-1.5 rounded-md bg-sky-50/60 px-2 py-1.5 text-[10px] text-sky-700 ring-1 ring-sky-600/10">
                        <Crop className="h-3 w-3" aria-hidden />
                        product.webp
                      </div>
                    </div>
                  </PreviewNode>

                  <Connector />

                  <PreviewNode
                    title="Crop image"
                    subtitle="70% · square"
                    accent="bg-sky-50 text-sky-700"
                    badge={
                      <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-brand-700">
                        done
                      </span>
                    }
                  >
                    <div className="flex h-16 items-center justify-center rounded-md bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400 ring-1 ring-slate-200">
                      <Crop className="h-5 w-5" aria-hidden />
                    </div>
                  </PreviewNode>

                  <Connector />

                  <div className="flex flex-col gap-3">
                    <PreviewNode
                      title="LLM"
                      subtitle="gemini · vision"
                      accent="bg-violet-50 text-violet-700"
                      badge={
                        <span className="flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-sky-700">
                          <span className="h-1 w-1 animate-pulse rounded-full bg-sky-500" />
                          run
                        </span>
                      }
                    >
                      <p className="rounded-md bg-slate-50 px-2 py-1.5 text-[10px] leading-relaxed text-slate-500 ring-1 ring-slate-200/70">
                        Write a launch post from the brief and photo…
                      </p>
                    </PreviewNode>
                    <PreviewNode
                      title="Response"
                      subtitle="final output"
                      accent="bg-rose-50 text-rose-700"
                    >
                      <div className="flex h-10 items-center gap-1.5 rounded-md bg-brand-50/60 px-2 text-[10px] text-brand-800 ring-1 ring-brand-600/10">
                        <Sparkles className="h-3 w-3" aria-hidden />
                        Ready when the model is
                      </div>
                    </PreviewNode>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2">
                  <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                    3 nodes succeeded · 1 running
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    1.42s
                  </span>
                </div>
              </div>
              <div
                aria-hidden
                className="absolute -bottom-4 -right-3 hidden rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-medium text-slate-600 shadow-panel sm:block"
              >
                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full bg-brand-500 align-middle" />
                No API key? Offline nodes still run.
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-slate-200 bg-slate-50/60">
          <div className="mx-auto w-full max-w-6xl px-5 py-20">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                Everything in one place
              </p>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-ink-950">
                A studio, an engine and an inspector
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Most workflow tools hide the interesting parts behind a queue.
                Confluence keeps the graph, the execution and the results in the
                same window.
              </p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-panel"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 ring-1 ring-brand-600/10">
                    <feature.icon className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <h3 className="mt-3.5 text-sm font-semibold text-ink-900">
                    {feature.title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600">
                    {feature.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Node library */}
        <section id="nodes" className="mx-auto w-full max-w-6xl px-5 py-20">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
            <div className="lg:sticky lg:top-24">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                Node library
              </p>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight text-ink-950">
                Small, composable, predictable
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Each node does one job and declares the type it speaks. The
                canvas only allows connections that make sense, so failures
                happen at design time rather than mid-run.
              </p>
              <ul className="mt-6 space-y-2 text-[13px] text-slate-600">
                {[
                  "Text and image ports with colour coding",
                  "Cycle detection before an edge is created",
                  "One-click auto layout and tidy graphs",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
              {NODES.map((node) => (
                <div key={node.name} className="flex items-start gap-4 p-5">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset ${node.tone}`}
                  >
                    <node.icon className="h-4.5 w-4.5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-ink-900">
                      {node.name}
                    </h3>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">
                      {node.body}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="border-y border-slate-200 bg-ink-950 text-white">
          <div className="mx-auto w-full max-w-6xl px-5 py-20">
            <div className="max-w-2xl">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-300">
                How it works
              </p>
              <h2 className="mt-2 text-balance text-3xl font-semibold tracking-tight">
                From idea to running pipeline in minutes
              </h2>
            </div>
            <ol className="mt-10 grid gap-6 md:grid-cols-3">
              {STEPS.map((step) => (
                <li
                  key={step.number}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"
                >
                  <span className="font-mono text-xs font-semibold text-brand-300">
                    {step.number}
                  </span>
                  <h3 className="mt-3 text-base font-semibold">{step.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Providers */}
        <section id="providers" className="mx-auto w-full max-w-6xl px-5 py-20">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-8 sm:p-10">
            <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-700">
                  Provider-agnostic
                </p>
                <h2 className="mt-2 text-balance text-2xl font-semibold tracking-tight text-ink-950">
                  Your models, your keys, your call
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  Add credentials in <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[12px] text-ink-800 ring-1 ring-slate-200">.env.local</code>{" "}
                  and restart. Nodes fall back gracefully with a clear message
                  when nothing is configured — the offline image pipeline keeps
                  working regardless.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Gemini", "Native API", "GEMINI_API_KEY"],
                  ["OpenAI", "Compatible endpoints", "OPENAI_API_KEY"],
                  ["Ollama", "Local models", "OLLAMA_BASE_URL"],
                ].map(([name, kind, env]) => (
                  <div
                    key={name}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                  >
                    <p className="text-sm font-semibold text-ink-900">{name}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{kind}</p>
                    <p className="mt-3 truncate font-mono text-[10px] text-slate-400">
                      {env}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto w-full max-w-6xl px-5 pb-24">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-700 to-ink-900 px-8 py-14 text-center shadow-panel sm:px-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(circle,white_1px,transparent_1px)] [background-size:22px_22px]"
            />
            <div className="relative">
              <h2 className="text-balance text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                Start with a template. Ship something real.
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-balance text-sm leading-relaxed text-brand-100">
                The image crop studio runs without any API key. Add a provider
                when you are ready for language models.
              </p>
              <Link
                href={session ? "/dashboard" : "/sign-up"}
                className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-brand-800 shadow-sm transition-transform hover:-translate-y-0.5"
              >
                {session ? "Go to your workflows" : "Create your workspace"}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-5 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Logo />
            <p className="mt-2 max-w-sm text-xs leading-relaxed text-slate-500">
              An independent, self-hosted visual workflow builder. Built with
              Next.js, Prisma and React Flow.
            </p>
          </div>
          <nav className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
            <a href="#features" className="hover:text-ink-900">
              Features
            </a>
            <a href="#nodes" className="hover:text-ink-900">
              Node library
            </a>
            <a href="#providers" className="hover:text-ink-900">
              Providers
            </a>
            <Link href="/sign-in" className="hover:text-ink-900">
              Sign in
            </Link>
            <Link href="/sign-up" className="hover:text-ink-900">
              Create account
            </Link>
          </nav>
        </div>
        <div className="border-t border-slate-100 py-4 text-center text-[11px] text-slate-400">
          © {new Date().getFullYear()} Confluence. Released under the MIT licence.
        </div>
      </footer>
    </div>
  );
}
