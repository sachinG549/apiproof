"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

export function DeleteProject({ projectId, name }: { projectId: string; name: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-3">
      <label className="block text-[13px] text-muted" htmlFor="confirm-delete">
        Type <span className="font-medium text-fg">{name}</span> to confirm.
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id="confirm-delete" value={confirm} onChange={(event) => setConfirm(event.target.value)} className="sm:max-w-xs" autoComplete="off" />
        <Button
          variant="danger"
          disabled={confirm !== name || busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const response = await fetch(`/api/projects/${projectId}`, { method: "DELETE" });
            if (!response.ok) {
              setBusy(false);
              setError("The project couldn't be deleted. Try again.");
              return;
            }
            router.push("/dashboard");
            router.refresh();
          }}
        >
          {busy ? "Deleting…" : "Delete project"}
        </Button>
      </div>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}
