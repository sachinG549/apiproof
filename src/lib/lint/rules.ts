import type { LintFinding, LintSeverity, Operation, ParsedSpec } from "@/lib/types";
import { LINT_RULES } from "@/lib/lint/catalog";

export { LINT_RULES };
import { isRecord } from "@/lib/util";


export function lintSpec(spec: ParsedSpec): LintFinding[] {
  const findings: LintFinding[] = [];
  const add = (rule: keyof typeof LINT_RULES, operation: Operation, message: string) => {
    findings.push({ rule, severity: LINT_RULES[rule].severity, method: operation.method.toUpperCase(), path: operation.path, message });
  };

  const bySummary = new Map<string, Operation[]>();
  for (const operation of spec.operations) {
    const key = operation.summary.trim().toLowerCase();
    if (!key || key === `${operation.method} ${operation.path}`.toLowerCase()) continue;
    bySummary.set(key, [...(bySummary.get(key) || []), operation]);
  }
  for (const group of bySummary.values()) {
    if (group.length < 2) continue;
    for (const operation of group) {
      const others = group
        .filter((item) => item !== operation)
        .map((item) => `${item.method.toUpperCase()} ${item.path}`)
        .join(", ");
      add("duplicate-summary", operation, `"${operation.summary}" is also the summary of ${others}.`);
    }
  }

  for (const operation of spec.operations) {
    const raw = rawOperation(spec.document, operation);
    const hasSummary = typeof raw?.summary === "string" && raw.summary.trim().length > 0;
    const hasDescription = typeof raw?.description === "string" && raw.description.trim().length > 0;
    if (!hasSummary && !hasDescription) add("missing-summary", operation, "Add a one-line summary that starts with a verb and names the resource.");
    if (typeof raw?.operationId !== "string") add("missing-operation-id", operation, `Add an operationId such as \`${suggestOperationId(operation)}\`.`);

    for (const parameter of operation.parameters) {
      if (!parameter.required || parameter.in === "header" || parameter.in === "cookie") continue;
      if (!parameter.description?.trim()) {
        add("undocumented-parameter", operation, `\`${parameter.name}\` (${parameter.in}) needs a description that says where its value comes from.`);
      }
    }

    const pathParams = operation.parameters.filter((parameter) => parameter.in === "path");
    if (pathParams.length >= 2 && pathParams.some((parameter) => parameter.name === "id")) {
      add("generic-id-parameter", operation, "Rename `{id}` to say which resource it identifies, for example `{orderId}`.");
    }

    const body = operation.requestBody?.schema;
    if (body?.properties && Object.keys(body.properties).length > 0 && !body.required?.length) {
      add("body-without-required", operation, "Mark the fields the server needs in the body schema's `required` list.");
    }

    const codes = Object.keys(operation.responses);
    const success = codes.find((code) => code.startsWith("2"));
    if (success && operation.method !== "delete" && !operation.responses[success]?.schema && success !== "204") {
      add("missing-success-schema", operation, `Describe the ${success} response body so agents can read the id it returns.`);
    }
    if (!codes.some((code) => code.startsWith("4"))) {
      add("no-error-responses", operation, "Document at least the 400 and 404 responses, with a message field.");
    }
  }

  const order: Record<LintSeverity, number> = { high: 0, medium: 1, low: 2 };
  return findings.sort((a, b) => order[a.severity] - order[b.severity] || a.path.localeCompare(b.path));
}

function rawOperation(document: Record<string, unknown>, operation: Operation): Record<string, unknown> | undefined {
  const paths = isRecord(document.paths) ? document.paths : {};
  const item = paths[operation.path];
  if (!isRecord(item)) return undefined;
  const raw = item[operation.method];
  return isRecord(raw) ? raw : undefined;
}

function suggestOperationId(operation: Operation): string {
  const nouns = operation.path
    .split("/")
    .filter((segment) => segment && !segment.startsWith("{"))
    .map((segment) => segment.replace(/[^a-zA-Z0-9]/g, ""));
  const noun = nouns[nouns.length - 1] || "resource";
  const verb = { get: operation.itemParam ? "get" : "list", post: "create", put: "replace", patch: "update", delete: "delete" }[operation.method];
  return `${verb}${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
}
