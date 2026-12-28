import type { LintSeverity } from "@/lib/types";

export const LINT_RULES: Record<string, { title: string; severity: LintSeverity; why: string }> = {
  "duplicate-summary": {
    title: "Operations share a summary",
    severity: "high",
    why: "Agents choose tools by name and summary. Two operations with the same summary look interchangeable, so the agent guesses.",
  },
  "missing-summary": {
    title: "No summary or description",
    severity: "high",
    why: "Without a summary, the only signal is the path. Agents often pick the wrong operation or skip the call.",
  },
  "missing-operation-id": {
    title: "No operationId",
    severity: "medium",
    why: "Generated tools fall back to a name built from the method and path, which agents match poorly against a task.",
  },
  "missing-success-schema": {
    title: "Success response has no schema",
    severity: "medium",
    why: "Agents copy ids from responses into the next call. With no schema, they can't tell which field holds the id.",
  },
  "undocumented-parameter": {
    title: "Required parameter has no description",
    severity: "medium",
    why: "Agents fill parameters from the description. A bare name such as `sid` or `ref` is often filled with the wrong value.",
  },
  "generic-id-parameter": {
    title: "Generic `{id}` in a nested path",
    severity: "medium",
    why: "When a path has several identifiers, a parameter named just `id` is ambiguous, and agents swap them.",
  },
  "body-without-required": {
    title: "Request body lists no required fields",
    severity: "low",
    why: "Agents send the smallest body they think will work. Without `required`, they leave out fields the server needs.",
  },
  "no-error-responses": {
    title: "No 4xx responses documented",
    severity: "low",
    why: "Documented errors tell an agent how to recover. Without them, a failed call usually ends the task.",
  },
};
