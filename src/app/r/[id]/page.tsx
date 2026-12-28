import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PublicReportPage } from "@/components/report/public-report";
import { getSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db/client";
import { createStore } from "@/lib/db/store";
import { toReport } from "@/lib/runs/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Report", robots: { index: false, follow: false } };

/** Links from before accounts existed stay public. Workspace runs open in the app for members only. */
export default async function LegacyReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const handle = await getDb();
  const store = createStore(handle);
  const run = await store.getRun(id);
  if (!run) notFound();
  if (run.workspaceId) {
    const session = await getSession();
    if (session?.membership.workspace.id === run.workspaceId && run.projectId) redirect(`/projects/${run.projectId}/runs/${run.id}`);
    notFound();
  }
  return <PublicReportPage report={toReport(run, await store.listResults(id))} />;
}
