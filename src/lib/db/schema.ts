import { boolean, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import type { LintFinding, StepRecord, Suggestion } from "@/lib/types";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  githubId: text("github_id").unique(),
  emailVerifiedAt: ts("email_verified_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    expiresAt: ts("expires_at").notNull(),
    lastSeenAt: ts("last_seen_at").notNull().defaultNow(),
    userAgent: text("user_agent"),
  },
  (table) => [index("sessions_user_idx").on(table.userId)],
);

export const authTokens = pgTable("auth_tokens", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  purpose: text("purpose").notNull(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const workspaces = pgTable("workspaces", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  plan: text("plan").notNull().default("free"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const workspaceMembers = pgTable(
  "workspace_members",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("owner"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.userId] }), index("members_user_idx").on(table.userId)],
);

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    specUrl: text("spec_url"),
    specText: text("spec_text"),
    tasks: jsonb("tasks").$type<string[]>().notNull().default([]),
    models: jsonb("models").$type<string[]>().notNull().default([]),
    threshold: integer("threshold").notNull().default(80),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (table) => [index("projects_workspace_idx").on(table.workspaceId)],
);

export const apiTokens = pgTable("api_tokens", {
  id: text("id").primaryKey(),
  workspaceId: text("workspace_id")
    .notNull()
    .references(() => workspaces.id, { onDelete: "cascade" }),
  createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  prefix: text("prefix").notNull(),
  lastUsedAt: ts("last_used_at"),
  createdAt: ts("created_at").notNull().defaultNow(),
  revokedAt: ts("revoked_at"),
});

export const providerKeys = pgTable(
  "provider_keys",
  {
    workspaceId: text("workspace_id")
      .notNull()
      .references(() => workspaces.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    encrypted: text("encrypted").notNull(),
    last4: text("last4").notNull(),
    model: text("model"),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.workspaceId, table.provider] })],
);

export const contactMessages = pgTable("contact_messages", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  topic: text("topic").notNull(),
  message: text("message").notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const runs = pgTable(
  "runs",
  {
    id: text("id").primaryKey(),
    createdAt: ts("created_at").notNull().defaultNow(),
    specHash: text("spec_hash").notNull(),
    specTitle: text("spec_title").notNull(),
    specVersion: text("spec_version").notNull(),
    openapi: text("openapi").notNull(),
    operationCount: integer("operation_count").notNull(),
    trimmed: boolean("trimmed").notNull().default(false),
    trimNote: text("trim_note"),
    specJson: jsonb("spec_json").$type<Record<string, unknown>>().notNull(),
    tasks: jsonb("tasks").$type<string[]>().notNull(),
    status: text("status").notNull(),
    cacheKey: text("cache_key").notNull(),
    ipHash: text("ip_hash"),
    notice: text("notice"),
    providerMode: text("provider_mode").notNull(),
    error: text("error"),
    workspaceId: text("workspace_id").references(() => workspaces.id, { onDelete: "cascade" }),
    projectId: text("project_id").references(() => projects.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => users.id, { onDelete: "set null" }),
    trigger: text("trigger").notNull().default("web"),
    label: text("label"),
    shareToken: text("share_token").unique(),
    lint: jsonb("lint").$type<LintFinding[]>(),
    completedAt: ts("completed_at"),
  },
  (table) => [index("runs_project_idx").on(table.projectId, table.createdAt), index("runs_workspace_idx").on(table.workspaceId, table.createdAt)],
);

export const taskResults = pgTable("task_results", {
  id: text("id").primaryKey(),
  runId: text("run_id")
    .notNull()
    .references(() => runs.id, { onDelete: "cascade" }),
  modelId: text("model_id").notNull(),
  modelLabel: text("model_label").notNull(),
  taskIndex: integer("task_index").notNull(),
  taskText: text("task_text").notNull(),
  status: text("status").notNull(),
  passed: boolean("passed"),
  failureMode: text("failure_mode"),
  explanation: text("explanation"),
  suggestion: jsonb("suggestion").$type<Suggestion | null>(),
  steps: jsonb("steps").$type<StepRecord[]>().notNull(),
  latencyMs: integer("latency_ms"),
  promptTokens: integer("prompt_tokens"),
  completionTokens: integer("completion_tokens"),
  checkSource: text("check_source"),
  usedFallback: boolean("used_fallback").notNull().default(false),
  error: text("error"),
  startedAt: ts("started_at"),
});

export const rateBuckets = pgTable(
  "rate_buckets",
  {
    bucketKey: text("bucket_key").notNull(),
    day: text("day").notNull(),
    count: integer("count").notNull(),
  },
  (table) => [primaryKey({ columns: [table.bucketKey, table.day] })],
);
