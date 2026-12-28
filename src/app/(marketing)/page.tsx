import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  GitPullRequest,
  KeyRound,
  ListChecks,
  ScanSearch,
  ShieldCheck,
  Wrench,
  XCircle,
} from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { CodeBlock } from "@/components/code-block";
import { getConfig } from "@/lib/config";

const problems = [
  {
    title: "Linters score the document, not the outcome",
    body: "A spec can have every description filled in and still lose agents at the hand-off between create and fetch. Readiness scores can't see that.",
  },
  {
    title: "Small edits move agent behavior",
    body: "Rewording one summary or merging two endpoints changes which tool a model picks. These regressions don't throw errors. Success rates just drop.",
  },
  {
    title: "You hear about it from customers",
    body: "Agents built on your API fail in someone else's product. By the time it's reported, the change that caused it shipped weeks ago.",
  },
];

const steps = [
  { icon: Boxes, title: "Connect a spec", body: "Point APIProof at an OpenAPI 3 or Swagger 2 document: upload it, paste it, or give a URL. It builds a stateful mock from it." },
  { icon: ListChecks, title: "Write the jobs", body: "Describe 1 to 25 tasks the way a user would ask an agent: “Create a customer, then invoice them.” Suggestions are generated from your operations." },
  { icon: ScanSearch, title: "Agents attempt them", body: "Claude, GPT, Gemini and Groq models get your operations as tools and work against the mock. Every call, argument and response is recorded." },
  { icon: GitPullRequest, title: "Gate every change", body: "Each run is scored and compared with the last one. CI fails when the pass rate drops below your threshold or a passing task regresses." },
];

const features = [
  { icon: CheckCircle2, title: "Graded from evidence", body: "Most tasks are scored from the call log: the right operations, success statuses, literals from the task, and ids carried from one call to the next. A judge model is used only when needed, and it must quote the log." },
  { icon: Boxes, title: "A stateful mock, not a replay", body: "POST stores the resource, GET returns it, a missing credential gets a 401, a missing field gets a 400. Multi-step tasks behave the way they would against a real backend, and your real API is never called." },
  { icon: Wrench, title: "Fixes, not just failures", body: "Each failure names the operation that caused it, its failure mode, and the spec change most likely to fix it, alongside static checks of the operations involved." },
  { icon: ShieldCheck, title: "Private by default", body: "Specs and reports belong to your workspace. Sharing is a per-report link you can turn off at any time." },
  { icon: KeyRound, title: "Bring your own model keys", body: "Use the shared models to start, or add your own Anthropic, OpenAI, Gemini or Groq key. Keys are encrypted at rest, and only the last four characters are ever shown." },
  { icon: GitPullRequest, title: "Built for CI", body: "A REST API, workspace tokens and a zero-dependency CLI that writes a job summary and exits non-zero on regressions." },
];

const faqs = [
  ["Does APIProof call my real API?", "No. Agents run against a mock built from your spec. It keeps state within a task, so a resource created in one step can be fetched in the next, but nothing leaves APIProof."],
  ["Which models can I test?", "Claude, GPT, Gemini, and Groq-hosted open models. Each project chooses which ones to run. With your own keys, you can choose the exact model id."],
  ["How is this different from an agent-readiness score?", "Readiness tools read your spec and count missing descriptions. APIProof gives the spec to real models and checks whether they finished the job. It also runs static checks, but only to explain the behavioral failures."],
  ["How big can a spec be?", "Up to 1.5 MB. Large specs are trimmed to the 40 operations most relevant to your tasks, so agents see a realistic tool set. The report says when that happened."],
  ["What does a run cost?", "Runs count against your plan's monthly quota. Re-running an identical spec, task list and model set returns the earlier report and doesn't use quota."],
];

function workflowFor(siteUrl: string): string {
  return `name: Agent regression tests
on: pull_request

jobs:
  apiproof:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Run APIProof
        run: |
          curl -fsSL ${siteUrl}/cli/apiproof.mjs -o apiproof.mjs
          node apiproof.mjs run --spec openapi.yaml --fail-on-regression
        env:
          APIPROOF_TOKEN: \${{ secrets.APIPROOF_TOKEN }}
          APIPROOF_PROJECT: \${{ vars.APIPROOF_PROJECT }}`;
}

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-60" aria-hidden />
        <div className="relative mx-auto max-w-6xl px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-[13px] text-muted shadow-card">
              <span className="size-1.5 rounded-full bg-pass" aria-hidden />
              Agent regression testing for OpenAPI
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-balance sm:text-6xl">
              Know when a spec change breaks the agents using your API.
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-8 text-muted text-pretty">
              APIProof runs Claude, GPT and Gemini through real multi-step tasks on a stateful mock of your OpenAPI spec. You see which tasks fail, why, and what to change. CI fails before a regression ships.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <ButtonLink href="/signup" size="lg">
                Start testing free <ArrowRight aria-hidden />
              </ButtonLink>
              <ButtonLink href="/docs" size="lg" variant="secondary">Read the quickstart</ButtonLink>
            </div>
            <p className="mt-4 text-[13px] text-faint">Free plan with 25 runs a month. No card required.</p>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <h2 className="max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">Agents are now a primary client of your API. Nobody tests them.</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {problems.map((item) => (
              <div key={item.title}>
                <h3 className="font-medium">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-16">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
          <p className="text-[13px] font-medium text-brand-ink">How it works</p>
          <h2 className="mt-2 max-w-2xl text-2xl font-semibold tracking-tight sm:text-3xl">From spec to a CI gate in about ten minutes</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-xl border border-line bg-surface p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                    <step.icon className="size-4" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-faint">0{index + 1}</span>
                </div>
                <h3 className="mt-4 font-medium">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-6 text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-y border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-x-10 gap-y-10 px-4 py-20 sm:px-6 md:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div key={feature.title}>
              <feature.icon className="size-5 text-brand-ink" aria-hidden />
              <h3 className="mt-3 font-medium">{feature.title}</h3>
              <p className="mt-1.5 text-sm leading-6 text-muted">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="text-[13px] font-medium text-brand-ink">CI</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">A failing check when agents get worse</h2>
            <p className="mt-4 text-[15px] leading-7 text-muted">
              Add one step to your pipeline. Each pull request uploads its spec, runs the project's task suite, and compares the result with the latest run on the target branch. The job summary lists every task that regressed, with a link to the trace.
            </p>
            <ul className="mt-5 space-y-2 text-sm text-muted">
              {["Pass-rate threshold per project", "--fail-on-regression for any task that went from pass to fail", "Identical specs are served from cache and use no quota"].map((item) => (
                <li key={item} className="flex gap-2">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-pass" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <ButtonLink href="/docs/ci" variant="secondary" className="mt-6">CI setup guide</ButtonLink>
          </div>
          <CodeBlock code={workflowFor(getConfig().siteUrl)} language="yaml" title=".github/workflows/apiproof.yml" />
        </div>
      </section>

      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {faqs.map(([question, answer]) => (
              <details key={question} className="group py-4">
                <summary className="flex items-center justify-between gap-4 text-[15px] font-medium">
                  {question}
                  <span className="text-faint transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-2 text-sm leading-6 text-muted">{answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">Test your API the way agents use it</h2>
            <p className="mt-2 text-muted">Start with one of nine public example specs, or bring your own.</p>
          </div>
          <div className="flex gap-3">
            <ButtonLink href="/signup" size="lg">Create a free account</ButtonLink>
            <ButtonLink href="/contact" size="lg" variant="secondary">Talk to us</ButtonLink>
          </div>
        </div>
      </section>
    </>
  );
}

const previewRows: { task: string; cells: ("pass" | "fail")[]; note?: string }[] = [
  { task: "Create a customer, then fetch them by id", cells: ["pass", "pass", "pass"] },
  { task: "Create an invoice for the new customer", cells: ["pass", "fail", "pass"], note: "Broken id hand-off" },
  { task: "List open invoices for a customer", cells: ["pass", "pass", "fail"], note: "Missing parameter" },
  { task: "Void the invoice you just created", cells: ["fail", "fail", "pass"], note: "Wrong operation" },
];

function ProductPreview() {
  return (
    <figure className="mx-auto mt-16 max-w-4xl" aria-label="Example of an APIProof report">
      <div className="overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-pop">
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <span className="whitespace-nowrap font-medium">Billing API</span>
            <span className="hidden text-faint sm:inline">·</span>
            <span className="hidden truncate font-mono text-faint sm:inline">pr-482 · a1c9e03</span>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md bg-fail-soft px-2 py-0.5 text-[12px] font-medium text-fail">
            <XCircle className="size-3" aria-hidden /> 2 regressions
          </span>
        </div>
        <div className="grid gap-px bg-line sm:grid-cols-3">
          {[
            ["Pass rate", "75%", "−17 pts vs main"],
            ["Tasks", "4", "3 models each"],
            ["Top issue", "POST /invoices", "customer id not linked"],
          ].map(([label, value, sub]) => (
            <div key={label} className="bg-surface px-4 py-3">
              <p className="text-[12px] text-faint">{label}</p>
              <p className="mt-0.5 truncate text-lg font-semibold tracking-tight">{value}</p>
              <p className="truncate text-[12px] text-muted">{sub}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-[13px]">
            <thead className="border-y border-line bg-subtle text-[12px] text-faint">
              <tr>
                <th className="px-4 py-2 font-medium">Task</th>
                {["Claude", "GPT", "Gemini"].map((model) => (
                  <th key={model} className="w-24 px-2 py-2 text-center font-medium">{model}</th>
                ))}
                <th className="px-4 py-2 font-medium">Failure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {previewRows.map((row) => (
                <tr key={row.task}>
                  <td className="px-4 py-2.5">{row.task}</td>
                  {row.cells.map((cell, index) => (
                    <td key={index} className="px-2 py-2.5 text-center">
                      {cell === "pass" ? (
                        <CheckCircle2 className="mx-auto size-4 text-pass" aria-label="Passed" />
                      ) : (
                        <XCircle className="mx-auto size-4 text-fail" aria-label="Failed" />
                      )}
                    </td>
                  ))}
                  <td className="px-4 py-2.5 text-muted">{row.note || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-[12px] text-faint">Illustrative report layout</figcaption>
    </figure>
  );
}
