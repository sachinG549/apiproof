import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublicReportPage } from "@/components/report/public-report";
import { getDb } from "@/lib/db/client";
import { createStore } from "@/lib/db/store";
import { runByShareToken } from "@/lib/runs/access";
import { toReport } from "@/lib/runs/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Shared report", robots: { index: false, follow: false } };

export default async function SharedReportPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const handle = await getDb();
  const run = await runByShareToken(handle, token);
  if (!run) notFound();
  return <PublicReportPage report={toReport(run, await createStore(handle).listResults(run.id))} />;
}
