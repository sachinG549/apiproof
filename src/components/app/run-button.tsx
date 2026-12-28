"use client";

import { Loader2, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";

export function RunButton({ projectId, disabled, label = "Run suite" }: { projectId: string; disabled?: boolean; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        disabled={disabled || busy}
        onClick={async () => {
          setBusy(true);
          setError(null);
          try {
            const response = await fetch(`/api/projects/${projectId}/runs`, { method: "POST" });
            const body = (await response.json()) as { id?: string; error?: string };
            if (!response.ok || !body.id) throw new Error(body.error || "The run couldn't start.");
            router.push(`/projects/${projectId}/runs/${body.id}`);
          } catch (caught) {
            setError(caught instanceof Error ? caught.message : "The run couldn't start.");
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}
        {busy ? "Starting…" : label}
      </Button>
      {error ? <p className="max-w-xs text-right text-[12px] text-fail" role="alert">{error}</p> : null}
    </div>
  );
}
