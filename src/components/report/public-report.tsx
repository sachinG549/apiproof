import { Logo } from "@/components/logo";
import { ButtonLink } from "@/components/ui/button";
import { ReportView } from "@/components/report/report-view";
import type { PublicReport } from "@/lib/types";

export function PublicReportPage({ report }: { report: PublicReport }) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden text-[13px] text-faint sm:inline">Shared report</span>
          </div>
          <ButtonLink href="/signup" size="sm">Test your own API</ButtonLink>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <ReportView report={report} />
      </main>
    </div>
  );
}
