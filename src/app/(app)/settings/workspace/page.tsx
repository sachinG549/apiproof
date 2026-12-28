import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/app/action-form";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { appContext } from "@/lib/app-context";
import { cn } from "@/lib/cn";
import { listProjects, monthStart } from "@/lib/workspace";
import { updateWorkspace } from "../actions";

export const metadata: Metadata = { title: "Workspace" };
export const dynamic = "force-dynamic";

export default async function WorkspaceSettingsPage() {
  const { handle, workspace, plan, used, session } = await appContext("/settings/workspace");
  const projects = await listProjects(handle, workspace.id);
  const start = monthStart();
  const reset = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const share = Math.min(100, Math.round((used / plan.monthlyRuns) * 100));
  return (
    <>
      <Card>
        <CardHeader title="Workspace" description="Projects, keys and tokens belong to the workspace." />
        <CardBody>
          <ActionForm action={updateWorkspace} submitLabel="Rename workspace" pendingLabel="Saving…">
            <Field label="Name" htmlFor="workspace-name">
              <Input id="workspace-name" name="name" defaultValue={workspace.name} required maxLength={80} className="sm:max-w-sm" disabled={!["owner", "admin"].includes(session.membership.role)} />
            </Field>
          </ActionForm>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              Plan <Badge tone="brand">{plan.name}</Badge>
            </span>
          }
          description="Usage resets on the first of each month (UTC)."
          action={plan.id === "free" ? <ButtonLink href="/contact?topic=team" size="sm">Upgrade to Team</ButtonLink> : <Link href="/contact?topic=support" className="text-[13px] text-brand-ink hover:underline">Change plan</Link>}
        />
        <CardBody className="space-y-5">
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="font-medium">Runs this month</span>
              <span className="tabular-nums text-muted">{used} of {plan.monthlyRuns.toLocaleString()}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-subtle">
              <div className={cn("h-full rounded-full", share >= 90 ? "bg-fail" : share >= 70 ? "bg-warn" : "bg-brand")} style={{ width: `${share}%` }} />
            </div>
            <p className="mt-1.5 text-[12px] text-faint">Resets {reset.toLocaleDateString("en-US", { month: "long", day: "numeric" })}. Cached re-runs of an identical spec and suite don't count.</p>
          </div>
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-muted">Projects</dt>
              <dd className="mt-0.5 font-medium tabular-nums">{projects.length} of {plan.projects}</dd>
            </div>
            <div>
              <dt className="text-muted">Tasks per suite</dt>
              <dd className="mt-0.5 font-medium tabular-nums">Up to {plan.maxTasks}</dd>
            </div>
            <div>
              <dt className="text-muted">CI access</dt>
              <dd className="mt-0.5 font-medium">{plan.ci ? "Included" : "Not included"}</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </>
  );
}
