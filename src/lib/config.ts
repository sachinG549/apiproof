function intEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export type PlanId = "free" | "team" | "enterprise";

export type PlanDefinition = {
  id: PlanId;
  name: string;
  monthlyRuns: number;
  projects: number;
  maxTasks: number;
  ci: boolean;
};

export type AppConfig = {
  maxSpecBytes: number;
  maxOperations: number;
  minTasks: number;
  maxTaskChars: number;
  rateLimitGlobal: number;
  maxAgentSteps: number;
  taskTimeoutMs: number;
  stepTimeoutMs: number;
  groqModel: string;
  groqFallbackModel: string;
  geminiModel: string;
  geminiFallbackModel: string;
  geminiThinkingLevel: string;
  anthropicModel: string;
  anthropicEffort: "low" | "medium" | "high";
  openaiModel: string;
  siteUrl: string;
  appSecret: string;
  allowStub: boolean;
  production: boolean;
  resendKey: string;
  emailFrom: string;
  contactInbox: string;
  githubClientId: string;
  githubClientSecret: string;
  adminEmails: string[];
  plans: Record<PlanId, PlanDefinition>;
};

export function getConfig(): AppConfig {
  const production = process.env.NODE_ENV === "production";
  const effort = process.env.ANTHROPIC_EFFORT;
  return {
    maxSpecBytes: intEnv("MAX_SPEC_BYTES", 1_500_000),
    maxOperations: intEnv("MAX_OPERATIONS", 40),
    minTasks: 1,
    maxTaskChars: 500,
    rateLimitGlobal: intEnv("RATE_LIMIT_GLOBAL_DAILY", 500),
    maxAgentSteps: intEnv("MAX_AGENT_STEPS", 8),
    taskTimeoutMs: intEnv("TASK_TIMEOUT_MS", 40_000),
    stepTimeoutMs: intEnv("STEP_TIMEOUT_MS", 18_000),
    groqModel: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
    groqFallbackModel: process.env.GROQ_FALLBACK_MODEL || "openai/gpt-oss-20b",
    geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    geminiFallbackModel: process.env.GEMINI_FALLBACK_MODEL || "gemini-3.8-flash",
    geminiThinkingLevel: process.env.GEMINI_THINKING_LEVEL || "",
    anthropicModel: process.env.ANTHROPIC_MODEL || "claude-opus-5-5",
    anthropicEffort: effort === "medium" || effort === "high" ? effort : "low",
    openaiModel: process.env.OPENAI_MODEL || "gpt-5",
    siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
    appSecret: process.env.APP_SECRET || (production ? "" : "apiproof-development-secret-do-not-use-in-production"),
    allowStub: !production && process.env.ALLOW_STUB_LLM === "1",
    production,
    resendKey: process.env.RESEND_API_KEY || "",
    emailFrom: process.env.EMAIL_FROM || "APIProof <onboarding@resend.dev>",
    contactInbox: process.env.CONTACT_INBOX || "",
    githubClientId: process.env.GITHUB_CLIENT_ID || "",
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET || "",
    adminEmails: (process.env.ADMIN_EMAILS || "")
      .split(",")
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean),
    plans: {
      free: { id: "free", name: "Free", monthlyRuns: intEnv("FREE_MONTHLY_RUNS", 25), projects: 3, maxTasks: 10, ci: true },
      team: { id: "team", name: "Team", monthlyRuns: intEnv("TEAM_MONTHLY_RUNS", 1000), projects: 50, maxTasks: 25, ci: true },
      enterprise: { id: "enterprise", name: "Enterprise", monthlyRuns: 100_000, projects: 1000, maxTasks: 50, ci: true },
    },
  };
}

export function planFor(plan: string): PlanDefinition {
  const plans = getConfig().plans;
  return plans[plan as PlanId] || plans.free;
}

export function githubOAuthEnabled(): boolean {
  const config = getConfig();
  return Boolean(config.githubClientId && config.githubClientSecret);
}
