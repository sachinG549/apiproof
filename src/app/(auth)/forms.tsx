"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { FormState } from "@/lib/forms";
import { requestPasswordReset, resetPassword, signIn, signUp } from "./actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signIn, {});
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <input type="hidden" name="next" value={next || ""} />
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus defaultValue={state.fields?.email} />
      </Field>
      <Field
        label={
          <span className="flex items-center justify-between">
            Password
            <Link href="/forgot-password" className="text-[13px] font-normal text-brand-ink hover:underline">Forgot password?</Link>
          </span>
        }
        htmlFor="password"
      >
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Signing in…">Sign in</SubmitButton>
    </form>
  );
}

export function SignupForm() {
  const [state, action] = useActionState<FormState, FormData>(signUp, {});
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field label="Name" htmlFor="name">
        <Input id="name" name="name" autoComplete="name" required autoFocus defaultValue={state.fields?.name} />
      </Field>
      <Field label="Work email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required defaultValue={state.fields?.email} />
      </Field>
      <Field label="Password" htmlFor="password" hint="At least 10 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <label className="flex items-start gap-2.5 text-[13px] leading-5 text-muted">
        <input type="checkbox" name="terms" required className="mt-0.5 size-4 accent-[var(--brand)]" />
        <span>
          I agree to the <Link href="/terms" className="text-brand-ink underline">terms</Link> and <Link href="/privacy" className="text-brand-ink underline">privacy policy</Link>.
        </span>
      </label>
      <SubmitButton className="w-full" size="lg" pendingLabel="Creating account…">Create account</SubmitButton>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  if (state.ok) {
    return (
      <div className="space-y-4">
        <Alert tone="success" title="Check your inbox">{state.message}</Alert>
        {state.data?.previewUrl ? (
          <Alert tone="info" title="Development mode">
            Email isn't configured, so here is the link: <a href={state.data.previewUrl}>open reset link</a>
          </Alert>
        ) : null}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <Field label="Email" htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required autoFocus defaultValue={state.fields?.email} />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Sending…">Send reset link</SubmitButton>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState<FormState, FormData>(resetPassword, {});
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <input type="hidden" name="token" value={token} />
      <Field label="New password" htmlFor="password" hint="At least 10 characters.">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required autoFocus />
      </Field>
      <Field label="Confirm password" htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Saving…">Set password and sign in</SubmitButton>
    </form>
  );
}
