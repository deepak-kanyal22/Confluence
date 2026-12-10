import { Logo } from "@/components/brand/logo";

const POINTS = [
  "Drag nodes onto a canvas and wire typed ports together.",
  "Run whole graphs or a single branch — independent nodes execute in parallel.",
  "Watch every node stream its status, output and timing live.",
];

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main id="main" className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink-900 p-12 lg:flex">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "radial-gradient(60% 50% at 20% 0%, rgba(20,184,166,0.35), transparent 70%), radial-gradient(50% 40% at 90% 100%, rgba(45,212,191,0.18), transparent 70%)",
          }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />

        <div className="relative">
          <Logo className="[&_span]:text-white" />
        </div>

        <div className="relative max-w-md">
          <h2 className="text-balance text-3xl font-semibold leading-tight text-white">
            Pipelines you can see, from input to answer.
          </h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((point) => (
              <li
                key={point}
                className="flex gap-3 text-sm leading-relaxed text-slate-300"
              >
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Self-hosted · Your data stays on your machine
        </p>
      </aside>

      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
