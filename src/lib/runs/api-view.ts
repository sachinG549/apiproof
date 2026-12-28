import type { DbHandle } from "@/lib/db/client";
import { createStore, type RunRecord } from "@/lib/db/store";
import { getConfig } from "@/lib/config";
import { compareReports } from "@/lib/runs/compare";
import { previousRun } from "@/lib/runs/access";
import { toReport } from "@/lib/runs/service";
import type { PublicReport } from "@/lib/types";

/** The JSON shape the CLI and REST clients read. Stable: add fields, don't rename them. */
export async function runForApi(handle: DbHandle, run: RunRecord, report: PublicReport, threshold: number | null, baselineRef?: string | null) {
  const siteUrl = getConfig().siteUrl;
  const done = report.results.filter((result) => result.status === "done" || result.status === "error").length;
  const complete = report.run.status === "complete" || report.run.status === "error";
  let baseline: { id: string; passRate: number | null; label: string | null; createdAt: string } | null = null;
  let changes: ReturnType<typeof compareReports> | null = null;
  if (complete) {
    const previous = await previousRun(handle, run, baselineRef);
    if (previous) {
      const previousReport = toReport(previous, await createStore(handle).listResults(previous.id));
      baseline = { id: previous.id, passRate: previousReport.summary.passRate, label: previous.label, createdAt: previous.createdAt };
      changes = compareReports(previousReport, report);
    }
  }
  const url = run.projectId ? `${siteUrl}/projects/${run.projectId}/runs/${run.id}` : `${siteUrl}/r/${run.id}`;
  return {
    id: run.id,
    projectId: run.projectId,
    status: complete ? "complete" : run.status,
    label: run.label,
    url,
    createdAt: run.createdAt,
    completedAt: run.completedAt,
    progress: { done, total: report.results.length },
    spec: { title: run.specTitle, version: run.specVersion, operations: run.operationCount, trimmed: run.trimmed },
    passRate: report.summary.passRate,
    passed: report.summary.passed,
    scored: report.summary.scored,
    threshold,
    meetsThreshold: threshold == null || report.summary.passRate == null ? null : report.summary.passRate >= threshold,
    models: report.summary.models.map((model) => ({
      id: model.modelId,
      label: model.modelLabel,
      passed: model.passed,
      failed: model.failed,
      unscored: model.unscored,
    })),
    baseline,
    regressions: (changes?.rows || [])
      .filter((row) => row.kind === "regressed")
      .map((row) => ({ task: row.task, model: row.modelLabel, failureMode: row.head?.failureMode || null, explanation: row.head?.explanation || null })),
    fixed: (changes?.rows || []).filter((row) => row.kind === "fixed").map((row) => ({ task: row.task, model: row.modelLabel })),
    failures: complete
      ? report.results
          .filter((result) => result.passed === false)
          .map((result) => ({
            task: result.taskText,
            model: result.modelLabel,
            failureMode: result.failureMode,
            explanation: result.explanation,
            fix: result.suggestion ? { method: result.suggestion.method, path: result.suggestion.path, title: result.suggestion.title, detail: result.suggestion.detail } : null,
          }))
      : [],
    lintFindings: report.lint.length,
  };
}
