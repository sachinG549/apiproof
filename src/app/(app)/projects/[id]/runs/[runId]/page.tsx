import { GitCompare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RunButton } from "@/components/app/run-button";
import { ShareControl } from "@/components/app/share-control";
import { ReportLive } from "@/components/report/report-live";
import { ButtonLink } from "@/components/ui/button";
import { appContext } from "@/lib/app-context";
import { getConfig } from "@/lib/config";
import { createStore } from "@/lib/db/store";
import { shortDate } from "@/lib/format";
import { compareReports } from "@/lib/runs/compare";
import { previousRun, runInWorkspace } from "@/lib/runs/access";
import { toReport } from "@/lib/runs/service";
import { getProject } from "@/lib/workspace";

export const metadata: Metadata = { title: "Run report" };
export const dynamic = "force-dynamic";

export default async function RunPage({ params }: { params: Promise<{ id: string; runId: string }> }) {
  const { id, runId } = await params;
  const { handle, workspace } = await appContext(`/projects/${id}/runs/${runId}`);
  const [project, run] = await Promise.all([getProject(handle, workspace.id, id), runInWorkspace(handle, runId, workspace.id)]);
  if (!project || !run || run.projectId !== project.id) notFound();
  const store = createStore(handle);
  const report = toReport(run, await store.listResults(run.id));
  const base = await previousRun(handle, run);
  let comparison = null;
  if (base && run.status === "complete") {
    const diff = compareReports(toReport(base, await store.listResults(base.id)), report);
    comparison = {
      baseId: base.id,
      baseLabel: base.label || `run of ${shortDate(base.createdAt)}`,
      baseRate: diff.baseRate,
      delta: diff.delta,
      regressed: diff.counts.regressed,
      fixed: diff.counts.fixed,
      compareHref: `/projects/${project.id}/compare?base=${base.id}&head=${run.id}`,
    };
  }
  const shareUrl = run.shareToken ? `${getConfig().siteUrl}/share/${run.shareToken}` : null;

  return (
    <>
      <nav className="mb-4 flex items-center gap-1.5 text-[13px] text-muted">
        <Link href="/dashboard" className="hover:text-fg">Projects</Link>/
        <Link href={`/projects/${project.id}`} className="hover:text-fg">{project.name}</Link>/
        <span className="text-faint">Run</span>
      </nav>
      <ReportLive
        initial={report}
        comparison={comparison}
        actions={
          <>
            {comparison ? (
              <ButtonLink href={comparison.compareHref} variant="secondary">
                <GitCompare aria-hidden /> Compare
              </ButtonLink>
            ) : null}
            <ShareControl runId={run.id} initialUrl={shareUrl} />
            <RunButton projectId={project.id} label="Run again" />
          </>
        }
      />
    </>
  );
}
