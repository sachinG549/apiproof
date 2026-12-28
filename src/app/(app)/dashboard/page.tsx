import { FolderPlus, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Sparkline } from "@/components/charts/sparkline";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/page-header";
import { appContext } from "@/lib/app-context";
import { cn } from "@/lib/cn";
import { timeAgo } from "@/lib/format";
import { latestRunsByProject, listProjects } from "@/lib/workspace";

export const metadata: Metadata = { title: "Projects" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { handle, workspace, plan, used, providers } = await appContext("/dashboard");
  const [projects, runs] = await Promise.all([listProjects(handle, workspace.id), latestRunsByProject(handle, workspace.id)]);
  const usage = Math.min(100, Math.round((used / plan.monthlyRuns) * 100));

  return (
    <>
      <PageHeader
        title="Projects"
        description="Each project is one API: a spec, the tasks agents should be able to do with it, and the history of every run."
        actions={
          projects.length ? (
            <ButtonLink href="/projects/new">
              <Plus aria-hidden /> New project
            </ButtonLink>
          ) : null
        }
      />

      {!providers.length ? (
        <Alert tone="warning" title="No model is available yet" className="mb-6">
          Runs need at least one model. <Link href="/settings/keys">Add an Anthropic, OpenAI, Gemini or Groq key</Link> to this workspace.
        </Alert>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-[13px] text-muted">Runs this month</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {used}
            <span className="text-base font-normal text-faint"> / {plan.monthlyRuns.toLocaleString()}</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle">
            <div className={cn("h-full rounded-full", usage >= 90 ? "bg-fail" : usage >= 70 ? "bg-warn" : "bg-brand")} style={{ width: `${usage}%` }} />
          </div>
        </Card>
        <Card className="p-4">
          <p className="text-[13px] text-muted">Projects</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {projects.length}
            <span className="text-base font-normal text-faint"> / {plan.projects}</span>
          </p>
          <p className="mt-2 text-[12px] text-faint">{plan.name} plan</p>
        </Card>
        <Card className="p-4">
          <p className="text-[13px] text-muted">Models available</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{providers.length}</p>
          <p className="mt-2 truncate text-[12px] text-faint">{providers.map((provider) => provider.label.split(" · ")[0]).join(", ") || "None"}</p>
        </Card>
      </div>

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderPlus aria-hidden />}
          title="Create your first project"
          description="Bring an OpenAPI spec, or start from an example like Stripe or GitHub. Your first run takes about a minute."
          action={
            <ButtonLink href="/projects/new">
              <Plus aria-hidden /> New project
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((project) => {
            const history = runs.get(project.id) || [];
            const latest = history.find((run) => run.status === "complete");
            const previous = latest ? history.slice(history.indexOf(latest) + 1).find((run) => run.status === "complete") : undefined;
            const delta = latest?.passRate != null && previous?.passRate != null ? latest.passRate - previous.passRate : null;
            const running = history[0] && history[0].status !== "complete" && history[0].status !== "error";
            return (
              <Link key={project.id} href={`/projects/${project.id}`} className="group">
                <Card className="flex h-full flex-col p-5 transition-colors group-hover:border-line-strong">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate font-semibold tracking-tight">{project.name}</h2>
                      <p className="mt-0.5 truncate text-[13px] text-muted">{project.description || latest?.specTitle || `${project.tasks.length} tasks`}</p>
                    </div>
                    {running ? <Badge tone="brand">Running</Badge> : latest ? (
                      <Badge tone={latest.passRate != null && latest.passRate >= project.threshold ? "pass" : "fail"}>
                        {latest.passRate != null && latest.passRate >= project.threshold ? "Above threshold" : "Below threshold"}
                      </Badge>
                    ) : <Badge>No runs yet</Badge>}
                  </div>
                  <div className="mt-5 flex items-end justify-between gap-4">
                    <div>
                      <p className="text-3xl font-semibold tracking-tight tabular-nums">{latest?.passRate != null ? `${latest.passRate}%` : "—"}</p>
                      <p className="mt-0.5 text-[12px] text-faint tabular-nums">
                        {delta != null ? <span className={cn(delta < 0 ? "text-fail" : delta > 0 ? "text-pass" : "")}>{delta > 0 ? "+" : ""}{delta} pts · </span> : null}
                        {latest ? `last run ${timeAgo(latest.createdAt)}` : "Run the suite to get a score"}
                      </p>
                    </div>
                    <Sparkline values={history.filter((run) => run.status === "complete").map((run) => run.passRate).reverse()} />
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-3 text-[12px] text-faint">
                    <span>{project.tasks.length} tasks</span>
                    <span>{project.models.length ? `${project.models.length} models` : "All models"}</span>
                    <span>Threshold {project.threshold}%</span>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
