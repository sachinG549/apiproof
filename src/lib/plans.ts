import { getConfig } from "@/lib/config";

/** Public plan descriptions. Limits come from config so the pricing page and enforcement never disagree. */
export function publicPlans() {
  const { plans } = getConfig();
  return [
    {
      id: "free",
      name: "Free",
      price: "$0",
      cadence: "forever",
      description: "For trying APIProof on one or two APIs.",
      cta: { href: "/signup", label: "Start free" },
      features: [
        `${plans.free.monthlyRuns} runs per month`,
        `${plans.free.projects} projects`,
        `Up to ${plans.free.maxTasks} tasks per suite`,
        "Shared models, or bring your own keys",
        "CI API and CLI",
        "Private reports with share links",
      ],
    },
    {
      id: "team",
      name: "Team",
      price: "Custom",
      cadence: "per workspace",
      description: "For API teams gating every pull request.",
      cta: { href: "/contact?topic=team", label: "Talk to us" },
      highlight: true,
      features: [
        `${plans.team.monthlyRuns.toLocaleString("en-US")} runs per month`,
        `${plans.team.projects} projects`,
        `Up to ${plans.team.maxTasks} tasks per suite`,
        "Everything in Free",
        "Priority support",
        "Invoice billing",
      ],
    },
    {
      id: "enterprise",
      name: "Enterprise",
      price: "Custom",
      cadence: "annual",
      description: "For platforms with many public APIs and compliance needs.",
      cta: { href: "/contact?topic=enterprise", label: "Contact sales" },
      features: ["Custom run volume", "Self-hosted deployment", "Custom model endpoints", "Security review and DPA", "Dedicated support"],
    },
  ];
}
