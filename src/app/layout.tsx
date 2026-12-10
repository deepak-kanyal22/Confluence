import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/toast";
import "./globals.css";

const sans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const mono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Confluence — visual AI workflow builder",
    template: "%s · Confluence",
  },
  description:
    "Design, run and inspect AI and image pipelines on a visual canvas. Local-first, self-hosted, and provider-agnostic.",
  applicationName: "Confluence",
  keywords: [
    "workflow builder",
    "AI pipelines",
    "visual programming",
    "image processing",
    "LLM",
  ],
  authors: [{ name: "Deepak Kanyal" }],
  openGraph: {
    title: "Confluence — visual AI workflow builder",
    description:
      "Design, run and inspect AI and image pipelines on a visual canvas.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh bg-white text-ink-900">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[110] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow"
        >
          Skip to content
        </a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
