"use client";

import { Globe, Lock } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";

export function ShareControl({ runId, initialUrl }: { runId: string; initialUrl: string | null }) {
  const [url, setUrl] = useState(initialUrl);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  async function toggle(enabled: boolean) {
    setBusy(true);
    try {
      const response = await fetch(`/api/runs/${runId}/share`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ enabled }) });
      const body = (await response.json()) as { url: string | null };
      if (response.ok) setUrl(body.url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative">
      <Button variant="secondary" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {url ? <Globe aria-hidden /> : <Lock aria-hidden />}
        {url ? "Shared" : "Share"}
      </Button>
      {open ? (
        <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-line bg-raised p-4 shadow-pop">
          <p className="text-sm font-medium">{url ? "Anyone with the link can view" : "Only your workspace can view"}</p>
          <p className="mt-1 text-[13px] leading-5 text-muted">
            {url ? "The link shows this report only: no other runs, no settings. Turning sharing off revokes the link." : "Create a read-only link to send to a teammate, vendor or customer."}
          </p>
          {url ? (
            <div className="mt-3 flex items-center gap-1 rounded-lg border border-line bg-subtle pl-2.5">
              <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-muted">{url}</span>
              <CopyButton value={url} />
            </div>
          ) : null}
          <div className="mt-3 flex justify-end">
            <Button size="sm" variant={url ? "danger" : "primary"} disabled={busy} onClick={() => toggle(!url)}>
              {busy ? "Saving…" : url ? "Turn off sharing" : "Create share link"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
