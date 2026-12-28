import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { getConfig } from "@/lib/config";
import "./globals.css";

const sans = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

const siteUrl = getConfig().siteUrl;

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "APIProof: regression tests for how AI agents use your API",
    template: "%s · APIProof",
  },
  description:
    "APIProof runs real AI agents against a stateful mock of your OpenAPI spec, scores whether they finish multi-step tasks, and fails your CI when a spec change makes agents worse.",
  openGraph: {
    title: "APIProof: regression tests for how AI agents use your API",
    description: "Multi-step agent task success for OpenAPI, across Claude, GPT and Gemini, on every pull request.",
    type: "website",
    url: siteUrl,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0c0f" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
