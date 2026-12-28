import { and, desc, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { decryptSecret, encryptSecret, hashToken, newSecret } from "@/lib/auth/crypto";
import { planFor } from "@/lib/config";
import { providerCatalog, type WorkspaceKey } from "@/lib/agent/providers";
import { UserError } from "@/lib/errors";
import { newId } from "@/lib/util";

export type Project = typeof schema.projects.$inferSelect;

export type RunSummaryRow = {
  id: string;
  createdAt: string;
  status: string;
  trigger: string;
  label: string | null;
  specTitle: string;
  specVersion: string;
  operationCount: number;
  taskCount: number;
  passed: number;
  scored: number;
  total: number;
  passRate: number | null;
};

// ---------- projects ----------

export async function listProjects({ db }: DbHandle, workspaceId: string): Promise<Project[]> {
  return db.select().from(schema.projects).where(eq(schema.projects.workspaceId, workspaceId)).orderBy(desc(schema.projects.updatedAt));
}

export async function getProject({ db }: DbHandle, workspaceId: string, projectId: string): Promise<Project | null> {
  const rows = await db
    .select()
    .from(schema.projects)
    .where(and(eq(schema.projects.id, projectId), eq(schema.projects.workspaceId, workspaceId)))
    .limit(1);
  return rows[0] || null;
}

export type ProjectInput = {
  name: string;
  description?: string;
  specUrl?: string | null;
  specText?: string | null;
  tasks?: string[];
  models?: string[];
  threshold?: number;
};

export function cleanProjectInput(input: Partial<ProjectInput>, maxTasks: number): Partial<ProjectInput> {
  const out: Partial<ProjectInput> = {};
  if (input.name !== undefined) {
    const name = String(input.name).trim().slice(0, 80);
    if (!name) throw new UserError("Give the project a name.");
    out.name = name;
  }
  if (input.description !== undefined) out.description = String(input.description).trim().slice(0, 400);
  if (input.specUrl !== undefined) out.specUrl = input.specUrl ? String(input.specUrl).trim().slice(0, 1000) : null;
  if (input.specText !== undefined) out.specText = input.specText ? String(input.specText) : null;
  if (input.tasks !== undefined) {
    if (!Array.isArray(input.tasks)) throw new UserError("Tasks must be a list.");
    const tasks = input.tasks.map((task) => String(task ?? "").trim()).filter(Boolean);
    if (tasks.length > maxTasks) throw new UserError(`Your plan allows up to ${maxTasks} tasks per project.`);
    if (tasks.some((task) => task.length > 500)) throw new UserError("Each task must be 500 characters or fewer.");
    out.tasks = tasks;
  }
  if (input.models !== undefined) {
    const valid = new Set(providerCatalog().map((entry) => entry.kind as string));
    out.models = (Array.isArray(input.models) ? input.models : []).map(String).filter((id) => valid.has(id));
  }
  if (input.threshold !== undefined) {
    const threshold = Math.round(Number(input.threshold));
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 100) throw new UserError("The pass-rate threshold must be between 0 and 100.");
    out.threshold = threshold;
  }
  return out;
}

export async function createProject(handle: DbHandle, workspaceId: string, userId: string, input: ProjectInput, plan: string): Promise<Project> {
  const limits = planFor(plan);
  const [{ count }] = await handle.db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.projects)
    .where(eq(schema.projects.workspaceId, workspaceId));
  if (Number(count) >= limits.projects) {
    throw new UserError(`The ${limits.name} plan includes ${limits.projects} projects. Delete one or contact us to upgrade.`, 402);
  }
  const clean = cleanProjectInput(input, limits.maxTasks);
  const now = new Date();
  const [project] = await handle.db
    .insert(schema.projects)
    .values({
      id: newId(),
      workspaceId,
      name: clean.name || "Untitled project",
      description: clean.description || "",
      specUrl: clean.specUrl ?? null,
      specText: clean.specText ?? null,
      tasks: clean.tasks || [],
      models: clean.models || [],
      threshold: clean.threshold ?? 80,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return project;
}

export async function updateProject(handle: DbHandle, workspaceId: string, projectId: string, input: Partial<ProjectInput>, plan: string): Promise<Project> {
  const clean = cleanProjectInput(input, planFor(plan).maxTasks);
  const rows = await handle.db
    .update(schema.projects)
    .set({ ...clean, updatedAt: new Date() })
    .where(and(eq(schema.projects.id, projectId), eq(schema.projects.workspaceId, workspaceId)))
    .returning();
  if (!rows[0]) throw new UserError("That project does not exist.", 404);
  return rows[0];
}

export async function deleteProject({ db }: DbHandle, workspaceId: string, projectId: string): Promise<void> {
  await db.delete(schema.projects).where(and(eq(schema.projects.id, projectId), eq(schema.projects.workspaceId, workspaceId)));
}

// ---------- run history ----------

export async function listProjectRuns(handle: DbHandle, projectId: string, limit = 50): Promise<RunSummaryRow[]> {
  const runs = await handle.db
    .select({
      id: schema.runs.id,
      createdAt: schema.runs.createdAt,
      status: schema.runs.status,
      trigger: schema.runs.trigger,
      label: schema.runs.label,
      specTitle: schema.runs.specTitle,
      specVersion: schema.runs.specVersion,
      operationCount: schema.runs.operationCount,
      tasks: schema.runs.tasks,
    })
    .from(schema.runs)
    .where(eq(schema.runs.projectId, projectId))
    .orderBy(desc(schema.runs.createdAt))
    .limit(limit);
  return attachScores(handle, runs);
}

export async function latestRunsByProject(handle: DbHandle, workspaceId: string): Promise<Map<string, RunSummaryRow[]>> {
  const runs = await handle.db
    .select({
      id: schema.runs.id,
      projectId: schema.runs.projectId,
      createdAt: schema.runs.createdAt,
      status: schema.runs.status,
      trigger: schema.runs.trigger,
      label: schema.runs.label,
      specTitle: schema.runs.specTitle,
      specVersion: schema.runs.specVersion,
      operationCount: schema.runs.operationCount,
      tasks: schema.runs.tasks,
    })
    .from(schema.runs)
    .where(eq(schema.runs.workspaceId, workspaceId))
    .orderBy(desc(schema.runs.createdAt))
    .limit(300);
  const scored = await attachScores(handle, runs);
  const byProject = new Map<string, RunSummaryRow[]>();
  runs.forEach((run, index) => {
    if (!run.projectId) return;
    const list = byProject.get(run.projectId) || [];
    if (list.length < 12) list.push(scored[index]);
    byProject.set(run.projectId, list);
  });
  return byProject;
}

async function attachScores(
  handle: DbHandle,
  runs: { id: string; createdAt: Date; status: string; trigger: string; label: string | null; specTitle: string; specVersion: string; operationCount: number; tasks: string[] }[],
): Promise<RunSummaryRow[]> {
  if (!runs.length) return [];
  const scores = await handle.db
    .select({
      runId: schema.taskResults.runId,
      passed: sql<number>`count(*) filter (where ${schema.taskResults.passed} = true)::int`,
      scored: sql<number>`count(*) filter (where ${schema.taskResults.passed} is not null)::int`,
      total: sql<number>`count(*)::int`,
    })
    .from(schema.taskResults)
    .where(inArray(schema.taskResults.runId, runs.map((run) => run.id)))
    .groupBy(schema.taskResults.runId);
  const byRun = new Map(scores.map((row) => [row.runId, row]));
  return runs.map((run) => {
    const score = byRun.get(run.id);
    const passed = Number(score?.passed || 0);
    const scoredCount = Number(score?.scored || 0);
    return {
      id: run.id,
      createdAt: run.createdAt.toISOString(),
      status: run.status,
      trigger: run.trigger,
      label: run.label,
      specTitle: run.specTitle,
      specVersion: run.specVersion,
      operationCount: run.operationCount,
      taskCount: run.tasks.length,
      passed,
      scored: scoredCount,
      total: Number(score?.total || 0),
      passRate: scoredCount ? Math.round((passed / scoredCount) * 100) : null,
    };
  });
}

// ---------- usage ----------

export function monthStart(date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

export async function runsThisMonth({ db }: DbHandle, workspaceId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(schema.runs)
    .where(and(eq(schema.runs.workspaceId, workspaceId), gte(schema.runs.createdAt, monthStart())));
  return Number(row?.count || 0);
}

export async function getWorkspace({ db }: DbHandle, workspaceId: string) {
  const rows = await db.select().from(schema.workspaces).where(eq(schema.workspaces.id, workspaceId)).limit(1);
  return rows[0] || null;
}

export async function renameWorkspace({ db }: DbHandle, workspaceId: string, name: string): Promise<void> {
  const clean = name.trim().slice(0, 80);
  if (!clean) throw new UserError("Give the workspace a name.");
  await db.update(schema.workspaces).set({ name: clean }).where(eq(schema.workspaces.id, workspaceId));
}

// ---------- API tokens ----------

export const TOKEN_PREFIX = "apf_";

export async function createApiToken({ db }: DbHandle, workspaceId: string, userId: string, name: string): Promise<{ token: string; id: string }> {
  const clean = name.trim().slice(0, 60);
  if (!clean) throw new UserError("Name the token after where it will be used, for example \"GitHub Actions\".");
  const { token: secret } = newSecret(24);
  const token = `${TOKEN_PREFIX}${secret}`;
  const id = newId();
  await db.insert(schema.apiTokens).values({
    id,
    workspaceId,
    createdBy: userId,
    name: clean,
    tokenHash: hashToken(token),
    prefix: token.slice(0, 10),
    createdAt: new Date(),
  });
  return { token, id };
}

export async function listApiTokens({ db }: DbHandle, workspaceId: string) {
  return db
    .select({
      id: schema.apiTokens.id,
      name: schema.apiTokens.name,
      prefix: schema.apiTokens.prefix,
      createdAt: schema.apiTokens.createdAt,
      lastUsedAt: schema.apiTokens.lastUsedAt,
    })
    .from(schema.apiTokens)
    .where(and(eq(schema.apiTokens.workspaceId, workspaceId), isNull(schema.apiTokens.revokedAt)))
    .orderBy(desc(schema.apiTokens.createdAt));
}

export async function revokeApiToken({ db }: DbHandle, workspaceId: string, tokenId: string): Promise<void> {
  await db
    .update(schema.apiTokens)
    .set({ revokedAt: new Date() })
    .where(and(eq(schema.apiTokens.id, tokenId), eq(schema.apiTokens.workspaceId, workspaceId)));
}

export async function authenticateApiToken({ db }: DbHandle, authorization: string | null): Promise<{ workspaceId: string; tokenId: string; userId: string | null }> {
  const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1] || "";
  if (!token.startsWith(TOKEN_PREFIX)) throw new UserError("Send an APIProof token as `Authorization: Bearer apf_…`.", 401);
  const rows = await db
    .select()
    .from(schema.apiTokens)
    .where(and(eq(schema.apiTokens.tokenHash, hashToken(token)), isNull(schema.apiTokens.revokedAt)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new UserError("That API token is not valid or has been revoked.", 401);
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await db.update(schema.apiTokens).set({ lastUsedAt: new Date() }).where(eq(schema.apiTokens.id, row.id));
  }
  return { workspaceId: row.workspaceId, tokenId: row.id, userId: row.createdBy };
}

// ---------- model keys ----------

export async function listProviderKeys({ db }: DbHandle, workspaceId: string) {
  return db
    .select({ provider: schema.providerKeys.provider, last4: schema.providerKeys.last4, model: schema.providerKeys.model, updatedAt: schema.providerKeys.updatedAt })
    .from(schema.providerKeys)
    .where(eq(schema.providerKeys.workspaceId, workspaceId));
}

export async function saveProviderKey({ db }: DbHandle, workspaceId: string, provider: string, apiKey: string, model: string): Promise<void> {
  if (!providerCatalog().some((entry) => entry.kind === provider)) throw new UserError("Choose a supported model provider.");
  const key = apiKey.trim();
  if (key.length < 12 || key.length > 400 || /\s/.test(key)) throw new UserError("That doesn't look like an API key.");
  const cleanModel = model.trim().slice(0, 100) || null;
  if (cleanModel && !/^[\w./:-]+$/.test(cleanModel)) throw new UserError("Model ids use letters, numbers, dots, dashes, slashes, and colons.");
  const values = { workspaceId, provider, encrypted: encryptSecret(key), last4: key.slice(-4), model: cleanModel, updatedAt: new Date() };
  await db
    .insert(schema.providerKeys)
    .values(values)
    .onConflictDoUpdate({ target: [schema.providerKeys.workspaceId, schema.providerKeys.provider], set: values });
}

export async function deleteProviderKey({ db }: DbHandle, workspaceId: string, provider: string): Promise<void> {
  await db.delete(schema.providerKeys).where(and(eq(schema.providerKeys.workspaceId, workspaceId), eq(schema.providerKeys.provider, provider)));
}

export async function loadWorkspaceKeys({ db }: DbHandle, workspaceId: string | null): Promise<WorkspaceKey[]> {
  if (!workspaceId) return [];
  const rows = await db.select().from(schema.providerKeys).where(eq(schema.providerKeys.workspaceId, workspaceId));
  const keys: WorkspaceKey[] = [];
  for (const row of rows) {
    try {
      keys.push({ provider: row.provider, apiKey: decryptSecret(row.encrypted), model: row.model });
    } catch (error) {
      console.error(`Could not decrypt the ${row.provider} key for workspace ${workspaceId}.`, error);
    }
  }
  return keys;
}
