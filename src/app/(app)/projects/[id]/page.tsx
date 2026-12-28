import { History, Settings2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RunButton } from "@/components/app/run-button";
import { TrendChart } from "@/components/charts/trend-chart";
import { CodeBlock } from "@/components/code-block";
import { StatusBadge } from "@/components/report/report-view";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { appContext } from "@/lib/app-context";
import { cn } from "@/lib/cn";
import { getConfig } from "@/lib/config";
import { shortDate, timeAgo } from "@/lib/format";
import { getProject, listProjectRuns } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Project" };
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { handle, workspace, providers } = await appContext(`/projects/${id}`);
  const project = await getProject(handle, workspace.id, id);
  if (!project) notFound();
  const runs = await listProjectRuns(handle, project.id);
  const complete = runs.filter((run) => run.status === "complete");
  const latest = complete[0];
  const previous = complete[1];
  const delta = latest?.passRate != null && previous?.passRate != null ? latest.passRate - previous.passRate : null;
  const chartPoints = [...complete]
    .slice(0, 30)
    .reverse()
    .map((run) => ({ id: run.id, href: `/projects/${project.id}/runs/${run.id}`, passRate: run.passRate, label: run.label || (run.trigger === "ci" ? "CI run" : "Manual run"), date: shortDate(run.createdAt) }));
  const canRun = providers.length > 0 && project.tasks.length > 0 && Boolean(project.specText || project.specUrl);
  const siteUrl = getConfig().siteUrl;

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/dashboard" className="hover:text-fg">Projects</Link>}
        title={project.name}
        description={project.description || undefined}
        actions={
          <>
            <ButtonLink href={`/projects/${project.id}/edit`} variant="secondary">
              <Settings2 aria-hidden /> Suite and settings
            </ButtonLink>
            <RunButton projectId={project.id} disabled={!canRun} />
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Latest pass rate" value={latest?.passRate != null ? `${latest.passRate}%` : "—"} sub={latest ? timeAgo(latest.createdAt) : "No completed runs"} />
        <Stat
          label="Change vs previous"
          value={delta == null ? "—" : `${delta > 0 ? "+" : ""}${delta} pts`}
          tone={delta == null ? undefined : delta < 0 ? "fail" : delta > 0 ? "pass" : undefined}
          sub={previous ? `from ${previous.passRate ?? "—"}%` : "Needs two runs"}
        />
        <Stat label="CI threshold" value={`${project.threshold}%`} sub={latest?.passRate != null ? (latest.passRate >= project.threshold ? "Latest run passes" : "Latest run fails the gate") : "—"} tone={latest?.passRate != null ? (latest.passRate >= project.threshold ? "pass" : "fail") : undefined} />
        <Stat label="Suite" value={`${project.tasks.length} tasks`} sub={project.models.length ? `${project.models.length} selected models` : "All available models"} />
      </div>

      {chartPoints.length ? (
        <Card className="mt-6">
          <CardHeader title="Pass rate by run" description="Each point is a completed run. Points below the threshold are red. Click one to open its report." />
          <CardBody>
            <TrendChart points={chartPoints} threshold={project.threshold} />
          </CardBody>
        </Card>
      ) : null}

      <Card className="mt-6">
        <CardHeader title="Runs" description="Newest first. Compare any run with the one before it to see which tasks changed." />
        {runs.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-line bg-subtle text-[12px] text-faint">
                <tr>
                  <th className="px-5 py-2 font-medium">Run</th>
                  <th className="px-3 py-2 font-medium">Spec</th>
                  <th className="px-3 py-2 font-medium">Pass rate</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-5 py-2 text-right font-medium">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {runs.map((run, index) => {
                  const before = runs.slice(index + 1).find((item) => item.status === "complete");
                  return (
                    <tr key={run.id} className="hover:bg-subtle/60">
                      <td className="px-5 py-3">
                        <Link href={`/projects/${project.id}/runs/${run.id}`} className="font-medium hover:text-brand-ink">
                          {run.label || (run.trigger === "ci" ? "CI run" : "Manual run")}
                        </Link>
                        <p className="text-[12px] text-faint">
                          {shortDate(run.createdAt)} · <span className="uppercase">{run.trigger}</span>
                        </p>
                      </td>
                      <td className="px-3 py-3 text-[13px] text-muted">
                        v{run.specVersion} · {run.operationCount} ops
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn("font-medium tabular-nums", run.passRate == null ? "text-faint" : run.passRate >= project.threshold ? "text-pass" : "text-fail")}>
                          {run.passRate == null ? "—" : `${run.passRate}%`}
                        </span>
                        <span className="ml-2 text-[12px] text-faint tabular-nums">
                          {run.passed}/{run.scored}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={run.status} />
                      </td>
                      <td className="px-5 py-3 text-right">
                        {run.status === "complete" && before ? (
                          <Link href={`/projects/${project.id}/compare?base=${before.id}&head=${run.id}`} className="text-[13px] text-brand-ink hover:underline">
                            Compare
                          </Link>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <CardBody>
            <EmptyState
              icon={<History aria-hidden />}
              title="No runs yet"
              description={canRun ? "Run the suite to get a baseline. Later runs are compared with it." : "Add a spec, at least one task, and a model key, then run the suite."}
              action={canRun ? <RunButton projectId={project.id} label="Run the first suite" /> : <ButtonLink href={`/projects/${project.id}/edit`} variant="secondary">Finish setup</ButtonLink>}
            />
          </CardBody>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Task suite" action={<Link href={`/projects/${project.id}/edit`} className="text-[13px] text-brand-ink hover:underline">Edit</Link>} />
          <ol className="divide-y divide-line">
            {project.tasks.map((task, index) => (
              <li key={`${index}-${task}`} className="flex gap-3 px-5 py-2.5 text-[13px]">
                <span className="font-mono text-faint">{index + 1}</span>
                <span>{task}</span>
              </li>
            ))}
          </ol>
          <div className="border-t border-line px-5 py-3 text-[12px] text-faint">
            Spec: {project.specUrl ? <span className="font-mono">{project.specUrl}</span> : "uploaded document"}
            {project.specUrl ? <Badge className="ml-2">re-fetched each run</Badge> : null}
          </div>
        </Card>
        <Card>
          <CardHeader title="Run from CI" description={<>Create a token in <Link href="/settings/tokens" className="text-brand-ink hover:underline">CI tokens</Link>, then set this project's id.</>} />
          <CardBody className="space-y-3">
            <CodeBlock
              title="shell"
              code={`curl -fsSL ${siteUrl}/cli/apiproof.mjs -o apiproof.mjs
APIPROOF_TOKEN=apf_… APIPROOF_PROJECT=${project.id} \\
  node apiproof.mjs run --spec openapi.yaml --fail-on-regression`}
            />
            <p className="text-[12px] text-faint">
              Project id <code className="font-mono text-muted">{project.id}</code> · <Link href="/docs/ci" className="text-brand-ink hover:underline">CI guide</Link>
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "pass" | "fail" }) {
  return (
    <Card className="p-4">
      <p className="text-[13px] text-muted">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tracking-tight tabular-nums", tone === "pass" && "text-pass", tone === "fail" && "text-fail")}>{value}</p>
      {sub ? <p className="mt-0.5 truncate text-[12px] text-faint">{sub}</p> : null}
    </Card>
  );
}
