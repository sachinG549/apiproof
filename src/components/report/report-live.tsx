"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ReportView, type ReportComparisonSummary } from "@/components/report/report-view";
import type { PublicReport } from "@/lib/types";

/** Drives a pending run by polling the advance endpoint, and re-renders as tasks are scored. */
export function ReportLive({ initial, actions, comparison }: { initial: PublicReport; actions?: ReactNode; comparison?: ReportComparisonSummary | null }) {
  const router = useRouter();
  const [report, setReport] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let cancelled = false;
    let status = initial.run.status;
    let failures = 0;
    async function loop() {
      while (!cancelled && status !== "complete" && status !== "error") {
        try {
          const response = await fetch(`/api/runs/${initial.run.id}/advance`, { method: "POST" });
          const body = (await response.json()) as PublicReport & { error?: string };
          if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
          if (cancelled) return;
          failures = 0;
          setError(null);
          setReport(body);
          status = body.run.status;
        } catch (caught) {
          failures += 1;
          if (failures >= 3) {
            if (!cancelled) setError(`The run paused: ${caught instanceof Error ? caught.message : "network error"}. Reload the page to resume.`);
            return;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000 * failures));
        }
      }
      if (!cancelled && initial.run.status !== "complete") router.refresh();
    }
    void loop();
    return () => {
      cancelled = true;
      started.current = false;
    };
  }, [initial.run.id, initial.run.status, router]);

  return <ReportView report={report} actions={actions} comparison={comparison} error={error} />;
}
