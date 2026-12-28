import { CopyButton } from "@/components/copy-button";
import { cn } from "@/lib/cn";

export function CodeBlock({ code, title, language, className }: { code: string; title?: string; language?: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-xl border border-line bg-subtle", className)}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-3 py-1.5">
        <span className="truncate font-mono text-[12px] text-faint">{title || language || "shell"}</span>
        <CopyButton value={code} />
      </div>
      <pre className="overflow-x-auto px-4 py-3 font-mono text-[12.5px] leading-6 text-fg">
        <code>{code}</code>
      </pre>
    </div>
  );
}
