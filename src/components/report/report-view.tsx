"use client";

import { AlertTriangle, CheckCircle2, ChevronRight, CircleDashed, Clock, Loader2, Wrench, XCircle } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { failureLabel } from "@/lib/failure-modes";
import { LINT_RULES } from "@/lib/lint/catalog";
import { unscoredReason } from "@/lib/unscored";
import type { LintFinding, PublicReport, PublicResult, StepRecord } from "@/lib/types";

export type ReportComparisonSummary = {
  baseId: string;
  baseLabel: string;
  baseRate: number | null;
  delta: number | null;
  regressed: number;
  fixed: number;
  compareHref: string;
};

type Tab = "results" | "fixes" | "checks";

export function ReportView({
  report,
  actions,
  comparison,
  error,
}: {
  report: PublicReport;
  actions?: ReactNode;
  comparison?: ReportComparisonSummary | null;
  error?: string | null;
}) {
  const [tab, setTab] = useState<Tab>("results");
  const [openId, setOpenId] = useState<string | null>(null);
  const running = report.run.status !== "complete" && report.run.status !== "error";
  const done = report.results.filter((result) => result.status === "done" || result.status === "error").length;
  const fixes = useMemo(() => groupFixes(report.results), [report.results]);
  const models = report.summary.models;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{report.run.specTitle}</h1>
            <Badge>v{report.run.specVersion}</Badge>
            <StatusBadge status={report.run.status} />
          </div>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
            <span>{new Date(report.run.createdAt).toLocaleString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} UTC</span>
            <span>{report.run.operationCount} operations</span>
            <span>{report.run.tasks.length} tasks × {models.length} {models.length === 1 ? "model" : "models"}</span>
            <span className="capitalize">{report.run.trigger === "ci" ? "CI" : report.run.trigger}</span>
            {report.run.label ? <span className="font-mono text-faint">{report.run.label}</span> : null}
          </p>
        </div>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </header>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {report.run.notice ? <Alert tone={report.run.providerMode === "stub" ? "warning" : "info"}>{report.run.notice}</Alert> : null}

      {running ? (
        <Card className="px-5 py-4">
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-medium">
              <Loader2 className="size-4 animate-spin text-brand-ink" aria-hidden />
              Running agents
            </span>
            <span className="tabular-nums text-muted">
              {done} of {report.results.length} attempts scored
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={report.results.length} aria-valuenow={done} aria-label="Run progress">
            <div className="h-full rounded-full bg-brand transition-all duration-500" style={{ width: `${Math.round((done / Math.max(report.results.length, 1)) * 100)}%` }} />
          </div>
          <p className="mt-2 text-[13px] text-faint">Keep this page open. Each model works through one task at a time.</p>
        </Card>
      ) : null}

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card className="flex flex-col justify-between p-5">
          <div>
            <p className="text-[13px] text-muted">Pass rate</p>
            <p className="mt-1 text-5xl font-semibold tracking-tight tabular-nums">
              {report.summary.passRate == null ? "—" : `${report.summary.passRate}%`}
            </p>
            <p className="mt-1 text-[13px] text-muted tabular-nums">
              {report.summary.passed} of {report.summary.scored} scored attempts passed
              {report.summary.total - report.summary.scored > 0 && !running ? ` · ${report.summary.total - report.summary.scored} unscored` : ""}
            </p>
          </div>
          {comparison ? <ComparisonStrip comparison={comparison} /> : null}
        </Card>
        <div className="grid gap-4 sm:grid-cols-2">
          {models.map((model) => {
            const decided = model.passed + model.failed;
            const rate = decided ? Math.round((model.passed / decided) * 100) : null;
            return (
              <Card key={model.modelId} className="p-5">
                <p className="truncate text-[13px] font-medium" title={model.modelLabel}>{model.modelLabel}</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">{rate == null ? "—" : `${rate}%`}</span>
                  <span className="text-[13px] text-muted tabular-nums">{model.passed}/{decided} passed</span>
                </div>
                <Meter value={rate} />
                <p className="mt-3 flex flex-wrap gap-x-3 text-[12px] text-faint tabular-nums">
                  {model.unscored ? <span>{model.unscored} unscored</span> : null}
                  {model.avgLatencyMs != null ? <span>{(model.avgLatencyMs / 1000).toFixed(1)}s avg</span> : null}
                  <span>{(model.promptTokens + model.completionTokens).toLocaleString()} tokens</span>
                </p>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="border-b border-line">
        <nav className="-mb-px flex gap-6 overflow-x-auto text-sm" aria-label="Report sections">
          <TabButton active={tab === "results"} onClick={() => setTab("results")}>Results</TabButton>
          <TabButton active={tab === "fixes"} onClick={() => setTab("fixes")} count={fixes.length}>Spec fixes</TabButton>
          <TabButton active={tab === "checks"} onClick={() => setTab("checks")} count={report.lint.length}>Static checks</TabButton>
        </nav>
      </div>

      {tab === "results" ? (
        <div className="space-y-4">
          <ResultMatrix report={report} onOpen={(id) => setOpenId(id)} />
          <div className="space-y-3">
            {report.run.tasks.map((task, index) => (
              <TaskCard key={`${index}-${task}`} index={index} task={task} results={report.results.filter((result) => result.taskIndex === index)} openId={openId} />
            ))}
          </div>
        </div>
      ) : null}
      {tab === "fixes" ? <FixList fixes={fixes} running={running} /> : null}
      {tab === "checks" ? <LintList findings={report.lint} /> : null}
    </div>
  );
}

function ComparisonStrip({ comparison }: { comparison: ReportComparisonSummary }) {
  const delta = comparison.delta;
  return (
    <Link href={comparison.compareHref} className="mt-5 block rounded-lg border border-line bg-subtle px-3 py-2.5 text-[13px] transition-colors hover:border-line-strong">
      <div className="flex items-center justify-between gap-2">
        <span className="text-muted">vs {comparison.baseLabel}</span>
        <ChevronRight className="size-3.5 text-faint" aria-hidden />
      </div>
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-medium tabular-nums">
        <span className={cn(delta == null ? "text-muted" : delta < 0 ? "text-fail" : delta > 0 ? "text-pass" : "text-muted")}>
          {delta == null ? "No baseline score" : `${delta > 0 ? "+" : ""}${delta} pts`}
        </span>
        {comparison.regressed ? <span className="text-fail">{comparison.regressed} regressed</span> : null}
        {comparison.fixed ? <span className="text-pass">{comparison.fixed} fixed</span> : null}
      </div>
    </Link>
  );
}

function Meter({ value }: { value: number | null }) {
  return (
    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-subtle">
      <div className={cn("h-full rounded-full", value == null ? "" : value >= 80 ? "bg-pass" : value >= 50 ? "bg-warn" : "bg-fail")} style={{ width: `${value ?? 0}%` }} />
    </div>
  );
}

function TabButton({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={cn("flex items-center gap-2 whitespace-nowrap border-b-2 pb-2.5 pt-1 font-medium transition-colors", active ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg")}
    >
      {children}
      {count ? <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] tabular-nums text-muted">{count}</span> : null}
    </button>
  );
}

export function StatusBadge({ status }: { status: string }) {
  if (status === "complete") return <Badge tone="pass">Complete</Badge>;
  if (status === "error") return <Badge tone="fail">Error</Badge>;
  if (status === "running") return <Badge tone="brand"><Loader2 className="animate-spin" aria-hidden />Running</Badge>;
  return <Badge>Queued</Badge>;
}

export function ResultIcon({ result, className }: { result: Pick<PublicResult, "status" | "passed"> | null; className?: string }) {
  const size = cn("size-4", className);
  if (!result) return <span className="text-faint">—</span>;
  if (result.status === "pending") return <CircleDashed className={cn(size, "text-faint")} aria-label="Queued" />;
  if (result.status === "running") return <Loader2 className={cn(size, "animate-spin text-brand-ink")} aria-label="Running" />;
  if (result.passed === true) return <CheckCircle2 className={cn(size, "text-pass")} aria-label="Passed" />;
  if (result.passed === false) return <XCircle className={cn(size, "text-fail")} aria-label="Failed" />;
  return <Clock className={cn(size, "text-warn")} aria-label="Unscored" />;
}

function ResultMatrix({ report, onOpen }: { report: PublicReport; onOpen: (id: string) => void }) {
  const models = report.summary.models;
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-sm">
          <thead className="border-b border-line bg-subtle text-[12px] text-faint">
            <tr>
              <th className="w-10 px-4 py-2 font-medium">#</th>
              <th className="px-2 py-2 font-medium">Task</th>
              {models.map((model) => (
                <th key={model.modelId} className="w-28 px-2 py-2 text-center font-medium">
                  <span className="block truncate" title={model.modelLabel}>{model.modelLabel.split(" · ")[0]}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {report.run.tasks.map((task, index) => (
              <tr key={`${index}-${task}`} className="hover:bg-subtle/60">
                <td className="px-4 py-2.5 font-mono text-[12px] text-faint">{index + 1}</td>
                <td className="px-2 py-2.5">
                  <a href={`#task-${index + 1}`} className="line-clamp-2 hover:text-brand-ink">{task}</a>
                </td>
                {models.map((model) => {
                  const result = report.results.find((item) => item.taskIndex === index && item.modelId === model.modelId) || null;
                  return (
                    <td key={model.modelId} className="px-2 py-2.5 text-center">
                      <a
                        href={`#task-${index + 1}`}
                        onClick={() => result && onOpen(result.id)}
                        className="inline-flex flex-col items-center gap-0.5"
                        title={result?.failureMode ? failureLabel(result.failureMode) : undefined}
                      >
                        <ResultIcon result={result} />
                        {result?.passed === false && result.failureMode ? (
                          <span className="max-w-24 truncate text-[11px] text-muted">{failureLabel(result.failureMode)}</span>
                        ) : null}
                      </a>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function TaskCard({ index, task, results, openId }: { index: number; task: string; results: PublicResult[]; openId: string | null }) {
  return (
    <Card id={`task-${index + 1}`} className="scroll-mt-20">
      <div className="flex items-start gap-3 border-b border-line px-5 py-3.5">
        <span className="mt-0.5 font-mono text-[12px] text-faint">{String(index + 1).padStart(2, "0")}</span>
        <h3 className="text-[15px] font-medium leading-6">{task}</h3>
      </div>
      <div className="divide-y divide-line">
        {results.map((result) => (
          <ResultRow key={`${result.id}-${openId === result.id}`} result={result} defaultOpen={openId === result.id} />
        ))}
      </div>
    </Card>
  );
}

function ResultRow({ result, defaultOpen }: { result: PublicResult; defaultOpen: boolean }) {
  const toolSteps = result.steps.filter((step) => step.kind === "tool").length;
  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <ResultIcon result={result} />
        <span className="text-sm font-medium">{result.modelLabel}</span>
        {result.passed === false && result.failureMode ? <Badge tone="fail">{failureLabel(result.failureMode)}</Badge> : null}
        {result.passed == null && (result.status === "done" || result.status === "error") ? <Badge tone="warn">Unscored · {unscoredReason(result)}</Badge> : null}
        {result.checkSource && result.checkSource !== "unscored" ? (
          <span className="text-[12px] text-faint">{result.checkSource === "deterministic" ? "graded from call log" : "judge with cited evidence"}</span>
        ) : null}
        {result.latencyMs != null ? <span className="ml-auto text-[12px] tabular-nums text-faint">{(result.latencyMs / 1000).toFixed(1)}s</span> : null}
      </div>
      {result.explanation ? <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">{result.explanation}</p> : null}
      {result.suggestion ? (
        <div className="mt-3 rounded-lg border border-brand/20 bg-brand-soft/60 px-4 py-3">
          <p className="flex items-center gap-2 text-[13px] font-medium text-brand-ink">
            <Wrench className="size-3.5" aria-hidden />
            {result.suggestion.title}
            <code className="font-mono text-[12px] font-normal">{result.suggestion.method} {result.suggestion.path}</code>
          </p>
          <p className="mt-1 text-[13px] leading-6 text-muted">{result.suggestion.detail}</p>
        </div>
      ) : null}
      {result.steps.length ? (
        <details className="group mt-3" open={defaultOpen}>
          <summary className="inline-flex items-center gap-1 text-[13px] font-medium text-brand-ink">
            <ChevronRight className="size-3.5 transition-transform group-open:rotate-90" aria-hidden />
            Trace · {toolSteps} {toolSteps === 1 ? "call" : "calls"}
          </summary>
          <ol className="mt-3 space-y-2 border-l border-line pl-4">
            {result.steps.map((step) => (
              <TraceStep key={step.index} step={step} />
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  );
}

function TraceStep({ step }: { step: StepRecord }) {
  if (step.kind === "reasoning") {
    return (
      <li className="text-[13px] leading-6 text-muted">
        <span className="mr-2 text-[11px] uppercase tracking-wide text-faint">Agent</span>
        {step.reasoning}
      </li>
    );
  }
  const ok = step.status != null && step.status < 300;
  return (
    <li>
      <details className="group/step rounded-lg border border-line bg-subtle">
        <summary className="flex flex-wrap items-center gap-2 px-3 py-2 font-mono text-[12px]">
          <span className={cn("rounded px-1.5 py-0.5 font-semibold", ok ? "bg-pass-soft text-pass" : "bg-fail-soft text-fail")}>{step.status ?? "—"}</span>
          <span className="font-semibold">{step.method || "CALL"}</span>
          <span className="min-w-0 break-all text-muted">{step.path || step.toolName}</span>
          {step.error ? <span className="text-fail">{step.error}</span> : null}
          <ChevronRight className="ml-auto size-3.5 text-faint transition-transform group-open/step:rotate-90" aria-hidden />
        </summary>
        <div className="grid gap-px border-t border-line bg-line md:grid-cols-2">
          <JsonPanel label="Arguments" value={step.args} />
          <JsonPanel label="Response" value={step.response} />
        </div>
      </details>
    </li>
  );
}

function JsonPanel({ label, value }: { label: string; value: unknown }) {
  return (
    <div className="min-w-0 bg-surface px-3 py-2">
      <p className="text-[11px] uppercase tracking-wide text-faint">{label}</p>
      <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-all font-mono text-[11.5px] leading-5 text-muted">{JSON.stringify(value ?? null, null, 2)}</pre>
    </div>
  );
}

type FixGroup = { key: string; method: string; path: string; title: string; detail: string; failureMode: string; tasks: Set<string>; models: Set<string>; count: number };

function groupFixes(results: PublicResult[]): FixGroup[] {
  const groups = new Map<string, FixGroup>();
  for (const result of results) {
    if (!result.suggestion || result.passed !== false) continue;
    const key = `${result.suggestion.method} ${result.suggestion.path} ${result.suggestion.failureMode}`;
    const group = groups.get(key) || {
      key,
      method: result.suggestion.method,
      path: result.suggestion.path,
      title: result.suggestion.title,
      detail: result.suggestion.detail,
      failureMode: result.suggestion.failureMode,
      tasks: new Set<string>(),
      models: new Set<string>(),
      count: 0,
    };
    group.tasks.add(result.taskText);
    group.models.add(result.modelLabel.split(" · ")[0]);
    group.count += 1;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || b.models.size - a.models.size);
}

function FixList({ fixes, running }: { fixes: FixGroup[]; running: boolean }) {
  if (!fixes.length) {
    return (
      <Card className="px-5 py-10 text-center">
        <CheckCircle2 className="mx-auto size-6 text-pass" aria-hidden />
        <p className="mt-3 font-medium">{running ? "No failures yet" : "No spec fixes needed"}</p>
        <p className="mt-1 text-sm text-muted">{running ? "Fixes appear here as failed attempts are scored." : "Every scored attempt passed. Check the static checks tab for lower-risk improvements."}</p>
      </Card>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Ranked by how many failed attempts each change would address. Fix the top item first, then re-run.</p>
      {fixes.map((fix, index) => (
        <Card key={fix.key} className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[12px] text-faint">#{index + 1}</span>
                <span className="font-medium">{fix.title}</span>
              </p>
              <code className="mt-1 block font-mono text-[12.5px] text-brand-ink">{fix.method} {fix.path}</code>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="fail">{failureLabel(fix.failureMode)}</Badge>
              <Badge>{fix.count} failed {fix.count === 1 ? "attempt" : "attempts"}</Badge>
            </div>
          </div>
          <p className="mt-3 text-sm leading-6 text-muted">{fix.detail}</p>
          <p className="mt-3 text-[12px] text-faint">
            Affects {fix.tasks.size} {fix.tasks.size === 1 ? "task" : "tasks"} on {[...fix.models].join(", ")}
          </p>
        </Card>
      ))}
    </div>
  );
}

function LintList({ findings }: { findings: LintFinding[] }) {
  if (!findings.length) {
    return (
      <Card className="px-5 py-10 text-center">
        <CheckCircle2 className="mx-auto size-6 text-pass" aria-hidden />
        <p className="mt-3 font-medium">No static issues found</p>
        <p className="mt-1 text-sm text-muted">The operations in this run pass every static check.</p>
      </Card>
    );
  }
  const byRule = new Map<string, LintFinding[]>();
  for (const finding of findings) byRule.set(finding.rule, [...(byRule.get(finding.rule) || []), finding]);
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">Static checks of the operations in this run. They explain behavioral failures. They don't affect the pass rate.</p>
      {[...byRule.entries()].map(([rule, items]) => {
        const info = LINT_RULES[rule];
        return (
          <Card key={rule}>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <AlertTriangle className={cn("size-4", items[0].severity === "high" ? "text-fail" : items[0].severity === "medium" ? "text-warn" : "text-faint")} aria-hidden />
                  {info?.title || rule}
                </span>
              }
              description={info?.why}
              action={<Badge tone={items[0].severity === "high" ? "fail" : items[0].severity === "medium" ? "warn" : "neutral"}>{items.length} {items.length === 1 ? "operation" : "operations"}</Badge>}
            />
            <ul className="divide-y divide-line">
              {items.slice(0, 25).map((item, index) => (
                <li key={`${item.method}${item.path}${index}`} className="flex flex-col gap-1 px-5 py-2.5 text-[13px] sm:flex-row sm:items-baseline sm:gap-4">
                  <code className="shrink-0 font-mono text-[12px] sm:w-72 sm:truncate">{item.method} {item.path}</code>
                  <span className="text-muted">{item.message}</span>
                </li>
              ))}
              {items.length > 25 ? <li className="px-5 py-2.5 text-[13px] text-faint">and {items.length - 25} more</li> : null}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
