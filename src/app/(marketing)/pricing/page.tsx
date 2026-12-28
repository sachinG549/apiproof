import { Check } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { publicPlans } from "@/lib/plans";

export const metadata: Metadata = { title: "Pricing", description: "APIProof plans: free to start, with team and enterprise options." };

const questions = [
  ["What counts as a run?", "One run is one spec version tested against a task suite, across every model the project selected. Re-running an identical spec, suite and model set returns the earlier report and doesn't count."],
  ["Do I pay for model usage?", "On the shared models, usage is part of your plan. With your own Anthropic, OpenAI, Gemini or Groq key, the provider bills you directly for those tokens, and the run still counts against your monthly quota."],
  ["What happens when I hit the limit?", "New runs are refused until the next calendar month (UTC). Existing reports stay available. Contact us to raise the limit."],
  ["Can I self-host?", "Yes. The engine is MIT-licensed, and Enterprise includes a supported self-hosted deployment."],
];

export default function PricingPage() {
  const plans = publicPlans();
  return (
    <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-2xl text-center">
        <h1 className="text-4xl font-semibold tracking-tight">Pricing</h1>
        <p className="mt-3 text-lg text-muted">Start free. Upgrade when agent reliability becomes part of how you ship.</p>
      </div>
      <div className="mt-12 grid gap-4 lg:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={cn("flex flex-col rounded-2xl border bg-surface p-6 shadow-card", plan.highlight ? "border-brand ring-4 ring-[var(--ring)]/30" : "border-line")}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">{plan.name}</h2>
              {plan.highlight ? <span className="rounded-md bg-brand-soft px-2 py-0.5 text-[12px] font-medium text-brand-ink">Most teams</span> : null}
            </div>
            <p className="mt-1 text-sm text-muted">{plan.description}</p>
            <p className="mt-6 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight">{plan.price}</span>
              <span className="text-sm text-faint">{plan.cadence}</span>
            </p>
            <ButtonLink href={plan.cta.href} variant={plan.highlight ? "primary" : "secondary"} className="mt-6 w-full">
              {plan.cta.label}
            </ButtonLink>
            <ul className="mt-6 space-y-2.5 text-sm">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2.5">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden />
                  <span className="text-muted">{feature}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="mx-auto mt-20 grid max-w-4xl gap-x-12 gap-y-8 md:grid-cols-2">
        {questions.map(([question, answer]) => (
          <div key={question}>
            <h3 className="font-medium">{question}</h3>
            <p className="mt-1.5 text-sm leading-6 text-muted">{answer}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
