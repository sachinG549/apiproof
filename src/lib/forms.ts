import { UserError } from "@/lib/errors";

export type FormState = { ok?: boolean; error?: string; message?: string; fields?: Record<string, string>; data?: Record<string, string> };

export function field(form: FormData, name: string, max = 2000): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

/** Runs a server action body and converts expected errors into form state. */
export async function formAction(form: FormData, run: () => Promise<FormState | void>): Promise<FormState> {
  try {
    return (await run()) || { ok: true };
  } catch (error) {
    if (error instanceof UserError) return { error: error.message, fields: echo(form) };
    if (isNavigationSignal(error)) throw error;
    console.error(error);
    return { error: "Something went wrong on our side. Please try again.", fields: echo(form) };
  }
}

function echo(form: FormData): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string" && !/password|token|key/i.test(key)) fields[key] = value;
  }
  return fields;
}

function isNavigationSignal(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return typeof digest === "string" && (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK") || digest === "NEXT_NOT_FOUND");
}
