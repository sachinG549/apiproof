import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "brand" | "pass" | "fail" | "warn";

const tones: Record<Tone, string> = {
  neutral: "bg-subtle text-muted border-line",
  brand: "bg-brand-soft text-brand-ink border-transparent",
  pass: "bg-pass-soft text-pass border-transparent",
  fail: "bg-fail-soft text-fail border-transparent",
  warn: "bg-warn-soft text-warn border-transparent",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[12px] font-medium leading-4 [&_svg]:size-3", tones[tone], className)}>
      {children}
    </span>
  );
}
