"use client";

import { useActionState } from "react";
import { Alert } from "@/components/ui/alert";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import type { FormState } from "@/lib/forms";
import { submitContact } from "./actions";

export function ContactForm({ defaults }: { defaults: { name?: string; email?: string; topic?: string } }) {
  const [state, action] = useActionState<FormState, FormData>(submitContact, {});
  if (state.ok) {
    return <Alert tone="success" title="Message sent">{state.message}</Alert>;
  }
  const value = (name: string, fallback = "") => state.fields?.[name] ?? fallback;
  return (
    <form action={action} className="space-y-4">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="name">
          <Input id="name" name="name" required autoComplete="name" defaultValue={value("name", defaults.name)} />
        </Field>
        <Field label="Work email" htmlFor="email">
          <Input id="email" name="email" type="email" required autoComplete="email" defaultValue={value("email", defaults.email)} />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Company" htmlFor="company" hint="Optional">
          <Input id="company" name="company" autoComplete="organization" defaultValue={value("company")} />
        </Field>
        <Field label="Topic" htmlFor="topic">
          <Select id="topic" name="topic" defaultValue={value("topic", defaults.topic || "general")}>
            <option value="general">General question</option>
            <option value="team">Team plan</option>
            <option value="enterprise">Enterprise or self-hosting</option>
            <option value="support">Product support</option>
            <option value="security">Security</option>
          </Select>
        </Field>
      </div>
      <Field label="How can we help?" htmlFor="message">
        <Textarea id="message" name="message" required rows={6} minLength={10} defaultValue={value("message")} placeholder="Tell us about your API, how many specs you maintain, and what you want agents to be able to do." />
      </Field>
      <div className="hidden" aria-hidden>
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <SubmitButton pendingLabel="Sending…">Send message</SubmitButton>
    </form>
  );
}
