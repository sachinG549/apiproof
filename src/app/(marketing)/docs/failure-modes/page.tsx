import type { Metadata } from "next";
import { FAILURE_MODE_INFO } from "@/lib/failure-modes";
import { LINT_RULES } from "@/lib/lint/catalog";

export const metadata: Metadata = { title: "Failure modes and checks" };

export default function FailureModesPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Failure modes and checks</h1>
      <p>Every failed attempt gets one failure mode: the first thing that went wrong. Each mode points to a kind of spec change.</p>

      <h2>Failure modes</h2>
      <div className="mt-4 divide-y divide-line rounded-xl border border-line">
        {Object.entries(FAILURE_MODE_INFO).map(([key, info]) => (
          <div key={key} className="px-5 py-4">
            <p className="font-medium text-fg">
              {info.label} <code className="ml-1">{key}</code>
            </p>
            <p className="!mt-1">{info.summary}</p>
            <p className="!mt-1">
              <strong>Usual fix:</strong> {info.fix}
            </p>
          </div>
        ))}
      </div>

      <h2>Static checks</h2>
      <p>
        Static checks read the operations in a run without calling a model. They don't change the pass rate. They help explain behavioral failures, and they show where to look first.
      </p>
      <div className="mt-4 divide-y divide-line rounded-xl border border-line">
        {Object.entries(LINT_RULES).map(([key, rule]) => (
          <div key={key} className="px-5 py-4">
            <p className="font-medium text-fg">
              {rule.title} <code className="ml-1">{key}</code> <span className="ml-1 text-[12px] uppercase tracking-wide text-faint">{rule.severity}</span>
            </p>
            <p className="!mt-1">{rule.why}</p>
          </div>
        ))}
      </div>
    </>
  );
}
