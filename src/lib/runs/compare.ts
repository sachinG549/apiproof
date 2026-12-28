import type { PublicReport, PublicResult } from "@/lib/types";

export type ChangeKind = "regressed" | "fixed" | "still_failing" | "still_passing" | "new" | "removed" | "unscored";

export type ComparisonRow = {
  task: string;
  modelId: string;
  modelLabel: string;
  kind: ChangeKind;
  base: PublicResult | null;
  head: PublicResult | null;
};

export type Comparison = {
  baseRate: number | null;
  headRate: number | null;
  delta: number | null;
  counts: Record<ChangeKind, number>;
  rows: ComparisonRow[];
};

const key = (task: string, modelId: string) => `${modelId}\u0000${task.replace(/\s+/g, " ").trim().toLowerCase()}`;

/** Matches results by task text and model, so reordering tasks between runs does not create false changes. */
export function compareReports(base: PublicReport, head: PublicReport): Comparison {
  const before = new Map(base.results.map((result) => [key(result.taskText, result.modelId), result]));
  const after = new Map(head.results.map((result) => [key(result.taskText, result.modelId), result]));
  const rows: ComparisonRow[] = [];
  for (const [id, result] of after) {
    const previous = before.get(id) || null;
    rows.push({ task: result.taskText, modelId: result.modelId, modelLabel: result.modelLabel, kind: classify(previous, result), base: previous, head: result });
  }
  for (const [id, result] of before) {
    if (after.has(id)) continue;
    rows.push({ task: result.taskText, modelId: result.modelId, modelLabel: result.modelLabel, kind: "removed", base: result, head: null });
  }
  const order: ChangeKind[] = ["regressed", "fixed", "still_failing", "new", "unscored", "still_passing", "removed"];
  rows.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.task.localeCompare(b.task));
  const counts = Object.fromEntries(order.map((kind) => [kind, rows.filter((row) => row.kind === kind).length])) as Record<ChangeKind, number>;
  const baseRate = base.summary.passRate;
  const headRate = head.summary.passRate;
  return { baseRate, headRate, delta: baseRate != null && headRate != null ? headRate - baseRate : null, counts, rows };
}

function classify(base: PublicResult | null, head: PublicResult): ChangeKind {
  if (!base) return "new";
  if (head.passed == null || base.passed == null) return "unscored";
  if (base.passed && !head.passed) return "regressed";
  if (!base.passed && head.passed) return "fixed";
  return head.passed ? "still_passing" : "still_failing";
}
