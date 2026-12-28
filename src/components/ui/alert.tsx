import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "info" | "success" | "warning" | "error";

const styles: Record<Tone, { box: string; Icon: typeof Info }> = {
  info: { box: "border-line bg-subtle text-fg", Icon: Info },
  success: { box: "border-pass/25 bg-pass-soft text-fg", Icon: CheckCircle2 },
  warning: { box: "border-warn/25 bg-warn-soft text-fg", Icon: AlertTriangle },
  error: { box: "border-fail/25 bg-fail-soft text-fg", Icon: XCircle },
};

const iconTone: Record<Tone, string> = { info: "text-muted", success: "text-pass", warning: "text-warn", error: "text-fail" };

export function Alert({ tone = "info", title, children, className }: { tone?: Tone; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { box, Icon } = styles[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("flex gap-3 rounded-lg border px-3.5 py-3 text-sm", box, className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", iconTone[tone])} aria-hidden />
      <div className="min-w-0 space-y-0.5 leading-6">
        {title ? <p className="font-medium">{title}</p> : null}
        {children ? <div className="text-muted [&_a]:text-brand-ink [&_a]:underline">{children}</div> : null}
      </div>
    </div>
  );
}
