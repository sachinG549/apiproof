"use client";

import { useActionState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { FormState } from "@/lib/forms";

export function TokenForm({ action }: { action: (previous: FormState, form: FormData) => Promise<FormState> }) {
  const [state, formAction] = useActionState<FormState, FormData>(action, {});
  return (
    <div className="space-y-4">
      {state.data?.token ? (
        <Alert tone="success" title="Copy this token now">
          <p>It won't be shown again. Store it as the <code className="font-mono">APIPROOF_TOKEN</code> secret in your CI.</p>
          <div className="mt-2 flex items-center gap-1 rounded-lg border border-line bg-surface pl-3">
            <code className="min-w-0 flex-1 truncate font-mono text-[12.5px] text-fg">{state.data.token}</code>
            <CopyButton value={state.data.token} />
          </div>
        </Alert>
      ) : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <form action={formAction} className="flex flex-col gap-3 sm:flex-row sm:items-end" key={state.data?.token}>
        <Field label="Token name" htmlFor="token-name" className="flex-1">
          <Input id="token-name" name="name" required maxLength={60} placeholder="GitHub Actions: billing-api" />
        </Field>
        <SubmitButton pendingLabel="Creating…">Create token</SubmitButton>
      </form>
    </div>
  );
}
