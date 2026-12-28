import type { FailureMode } from "@/lib/types";

export const FAILURE_MODE_INFO: Record<FailureMode, { label: string; summary: string; fix: string }> = {
  wrong_operation: {
    label: "Wrong operation",
    summary: "The agent called a different operation than the one the task needed, or never called the right one.",
    fix: "Start the summary with the verb and noun a person would use, and say how this operation differs from its neighbors.",
  },
  missing_parameter: {
    label: "Missing parameter",
    summary: "A required path, query, or body value was missing, or a literal from the task never made it into the request.",
    fix: "Describe each required parameter and say which earlier response field supplies it.",
  },
  ambiguous_parameter: {
    label: "Ambiguous parameter",
    summary: "The operation has parameters with similar names, and the agent filled the wrong one.",
    fix: "Use one name for an identifier across paths, bodies, and responses, and describe what each one identifies.",
  },
  unclear_id_linkage: {
    label: "Broken id hand-off",
    summary: "A follow-up call used an id that never appeared in an earlier response, so the steps weren't actually connected.",
    fix: "In the create response, describe the field that holds the id used by the next call, and add a two-call example.",
  },
  auth_confusion: {
    label: "Auth missed",
    summary: "The operation needs a credential, and the agent sent none.",
    fix: "Name the header or scheme in the operation description, not only in global security.",
  },
  schema_mismatch: {
    label: "Schema mismatch",
    summary: "The request body was rejected: wrong types or missing required fields.",
    fix: "Put a complete request example next to the schema and list the required fields.",
  },
  gave_up: {
    label: "Gave up",
    summary: "The agent stopped before finishing, usually because nothing in the spec connected the steps.",
    fix: "Describe the workflow in the operation descriptions, naming both operations and the id that links them.",
  },
  hallucinated_endpoint: {
    label: "Invented endpoint",
    summary: "The agent called a tool that doesn't exist in the spec.",
    fix: "Use the task's vocabulary in the summary and operationId so the real operation is the obvious match.",
  },
  quota_exhausted: {
    label: "Model quota",
    summary: "The model provider rate-limited the request after retries. This isn't a spec problem.",
    fix: "Add your own key in Settings → Model keys, or re-run later.",
  },
  judge_unverified: {
    label: "Unverified claim",
    summary: "The judge couldn't point to a line in the call log showing the task was done, so the task wasn't counted as passed.",
    fix: "Make the task specific enough to check from the calls, for example by naming the resource and the values.",
  },
};

export function failureLabel(mode: string | null | undefined): string {
  if (!mode) return "";
  return FAILURE_MODE_INFO[mode as FailureMode]?.label || mode.replace(/_/g, " ");
}
