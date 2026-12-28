import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ResultIcon } from "@/components/report/report-view";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { appContext } from "@/lib/app-context";
import { cn } from "@/lib/cn";
import { createStore } from "@/lib/db/store";
import { failureLabel } from "@/lib/failure-modes";
import { shortDate } from "@/lib/format";
import { compareReports, type ChangeKind } from "@/lib/runs/compare";
import { runInWorkspace } from "@/lib/runs/access";
import { toReport } from "@/lib/runs/service";
import { getProject, listProjectRuns } from "@/lib/workspace";

export const metadata: Metadata = { title: "Compare runs" };
export const dynamic = "force-dynamic";

const KIND: Record<ChangeKind, { label: string; tone: "fail" | "pass" | "warn" | "neutral" | "brand" }> = {
  regressed: { label: "Regressed", tone: "fail" },
  fixed: { label: "Fixed", tone: "pass" },
  still_failing: { label: "Still failing", tone: "warn" },
  still_passing: { label: "Still passing", tone: "neutral" },
  new: { label: "New", tone: "brand" },
  removed: { label: "Removed", tone: "neutral" },
  unscored: { label: "Unscored", tone: "neutral" },
};

export default async function ComparePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ base?: string; head?: string }> }) {
  const { id } = await params;
  const query = await searchParams;
  const { handle, workspace } = await appContext(`/projects/${id}/compare`);
  const project = await getProject(handle, workspace.id, id);
  if (!project) notFound();
  const runs = (await listProjectRuns(handle, project.id, 100)).filter((run) => run.status === "complete");
  const headId = query.head || runs[0]?.id;
  const baseId = query.base || runs.find((run) => run.id !== headId)?.id;
  const crumbs = (
    <span className="flex items-center gap-1.5">
      <Link href="/dashboard" className="hover:text-fg">Projects</Link>/
      <Link href={`/projects/${project.id}`} className="hover:text-fg">{project.name}</Link>
    </span>
  );
  if (!headId || !baseId) {
    return (
      <>
        <PageHeader eyebrow={crumbs} title="Compare runs" />
        <EmptyState title="Two completed runs are needed" description="Run the suite again after changing your spec to see which tasks improved or regressed." />
      </>
    );
  }
  const [base, head] = await Promise.all([runInWorkspace(handle, baseId, workspace.id), runInWorkspace(handle, headId, workspace.id)]);
  if (!base || !head || base.projectId !== project.id || head.projectId !== project.id) notFound();
  const store = createStore(handle);
  const diff = compareReports(toReport(base, await store.listResults(base.id)), toReport(head, await store.listResults(head.id)));
  const name = (run: typeof base) => run.label || `${run.trigger === "ci" ? "CI" : "Manual"} · ${shortDate(run.createdAt)}`;
  const changed = diff.rows.filter((row) => row.kind !== "still_passing");
  const unchanged = diff.rows.filter((row) => row.kind === "still_passing");

  return (
    <>
      <PageHeader eyebrow={crumbs} title="Compare runs" description="Results are matched by task text and model, so reordering the suite doesn't show up as a change." />

      <form className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end" method="get">
        <RunSelect name="base" label="Baseline" value={baseId} runs={runs} />
        <ArrowRight className="mx-1 hidden size-4 self-center text-faint sm:block" aria-hidden />
        <RunSelect name="head" label="Compared run" value={headId} runs={runs} />
        <Button type="submit" variant="secondary">Compare</Button>
      </form>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-[13px] text-muted">Pass rate</p>
          <p className="mt-1 flex items-baseline gap-2 text-2xl font-semibold tabular-nums">
            <span className="text-faint">{diff.baseRate ?? "—"}%</span>
            <ArrowRight className="size-4 self-center text-faint" aria-hidden />
            <span>{diff.headRate ?? "—"}%</span>
          </p>
          <p className={cn("mt-1 text-[13px] font-medium tabular-nums", diff.delta == null ? "text-faint" : diff.delta < 0 ? "text-fail" : diff.delta > 0 ? "text-pass" : "text-muted")}>
            {diff.delta == null ? "Not comparable" : `${diff.delta > 0 ? "+" : ""}${diff.delta} points`}
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] text-muted">Regressed</p>
          <p className={cn("mt-1 text-2xl font-semibold tabular-nums", diff.counts.regressed > 0 && "text-fail")}>{diff.counts.regressed}</p>
          <p className="mt-1 text-[13px] text-faint">passed before, fail now</p>
        </Card>
        <Card className="p-5">
          <p className="text-[13px] text-muted">Fixed</p>
          <p className={cn("mt-1 text-2xl font-semibold tabular-nums", diff.counts.fixed > 0 && "text-pass")}>{diff.counts.fixed}</p>
          <p className="mt-1 text-[13px] text-faint">failed before, pass now</p>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Changes"
          description={`${name(base)} → ${name(head)}`}
          action={
            <span className="flex gap-2 text-[13px]">
              <Link href={`/projects/${project.id}/runs/${base.id}`} className="text-brand-ink hover:underline">Baseline report</Link>
              <Link href={`/projects/${project.id}/runs/${head.id}`} className="text-brand-ink hover:underline">Compared report</Link>
            </span>
          }
        />
        {changed.length ? (
          <ul className="divide-y divide-line">
            {changed.map((row) => (
              <li key={`${row.modelId}-${row.task}`} className="grid gap-2 px-5 py-3.5 sm:grid-cols-[110px_minmax(0,1fr)_auto] sm:items-start sm:gap-4">
                <Badge tone={KIND[row.kind].tone} className="w-fit">{KIND[row.kind].label}</Badge>
                <div className="min-w-0">
                  <p className="text-sm">{row.task}</p>
                  <p className="mt-0.5 text-[12px] text-faint">{row.modelLabel}</p>
                  {row.head?.passed === false && row.head.explanation ? (
                    <p className="mt-1.5 text-[13px] leading-5 text-muted">
                      {row.head.failureMode ? <span className="font-medium text-fail">{failureLabel(row.head.failureMode)}: </span> : null}
                      {row.head.explanation}
                    </p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <ResultIcon result={row.base} />
                  <ArrowRight className="size-3.5 text-faint" aria-hidden />
                  <ResultIcon result={row.head} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-6 text-sm text-muted">No task changed outcome between these runs.</p>
        )}
        {unchanged.length ? <p className="border-t border-line px-5 py-3 text-[13px] text-faint">{unchanged.length} attempts passed in both runs.</p> : null}
      </Card>
    </>
  );
}

function RunSelect({ name, label, value, runs }: { name: string; label: string; value: string; runs: { id: string; label: string | null; createdAt: string; passRate: number | null; trigger: string }[] }) {
  return (
    <label className="flex-1 text-[13px] font-medium">
      {label}
      <Select name={name} defaultValue={value} className="mt-1.5">
        {runs.map((run) => (
          <option key={run.id} value={run.id}>
            {(run.label || (run.trigger === "ci" ? "CI run" : "Manual run")) + ` · ${shortDate(run.createdAt)} · ${run.passRate ?? "—"}%`}
          </option>
        ))}
      </Select>
    </label>
  );
}
