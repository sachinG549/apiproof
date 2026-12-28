import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, type DbHandle } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import type { LintFinding, StepRecord, Suggestion } from "@/lib/types";

export type RunStatus = "pending" | "running" | "complete" | "error";
export type ResultStatus = "pending" | "running" | "done" | "error";
export type ProviderMode = "live" | "stub" | "partial";
export type RunTrigger = "web" | "api" | "ci";

export type RunRecord = {
  id: string;
  createdAt: string;
  specHash: string;
  specTitle: string;
  specVersion: string;
  openapi: string;
  operationCount: number;
  trimmed: boolean;
  trimNote: string | null;
  specJson: Record<string, unknown>;
  tasks: string[];
  status: RunStatus;
  cacheKey: string;
  ipHash: string | null;
  notice: string | null;
  providerMode: ProviderMode;
  error: string | null;
  workspaceId: string | null;
  projectId: string | null;
  createdBy: string | null;
  trigger: RunTrigger;
  label: string | null;
  shareToken: string | null;
  lint: LintFinding[] | null;
  completedAt: string | null;
};

export type ResultRecord = {
  id: string;
  runId: string;
  modelId: string;
  modelLabel: string;
  taskIndex: number;
  taskText: string;
  status: ResultStatus;
  passed: boolean | null;
  failureMode: string | null;
  explanation: string | null;
  suggestion: Suggestion | null;
  steps: StepRecord[];
  latencyMs: number | null;
  promptTokens: number | null;
  completionTokens: number | null;
  checkSource: string | null;
  usedFallback: boolean;
  error: string | null;
  startedAt: string | null;
};

export interface Store {
  handle: DbHandle;
  createRun(run: RunRecord, results: ResultRecord[]): Promise<void>;
  getRun(id: string): Promise<RunRecord | null>;
  findCached(cacheKey: string): Promise<RunRecord | null>;
  listResults(runId: string): Promise<ResultRecord[]>;
  claimNext(runId: string, modelId?: string): Promise<ResultRecord | null>;
  reclaimStale(runId: string, olderThanMs: number): Promise<void>;
  saveResult(id: string, patch: Partial<ResultRecord>): Promise<void>;
  markRun(id: string, status: RunStatus, error?: string | null): Promise<void>;
  bumpRate(key: string, day: string): Promise<number>;
}

export async function getStore(): Promise<Store> {
  return createStore(await getDb());
}

export function createStore(handle: DbHandle): Store {
  const { db } = handle;
  return {
    handle,
    async createRun(run, results) {
      await db.insert(schema.runs).values({
        ...run,
        createdAt: new Date(run.createdAt),
        completedAt: run.completedAt ? new Date(run.completedAt) : null,
      });
      if (results.length) {
        await db.insert(schema.taskResults).values(
          results.map((result) => ({ ...result, startedAt: result.startedAt ? new Date(result.startedAt) : null })),
        );
      }
    },
    async getRun(id) {
      const rows = await db.select().from(schema.runs).where(eq(schema.runs.id, id)).limit(1);
      return rows[0] ? mapRun(rows[0]) : null;
    },
    async findCached(cacheKey) {
      const rows = await db
        .select()
        .from(schema.runs)
        .where(and(eq(schema.runs.cacheKey, cacheKey), eq(schema.runs.status, "complete")))
        .orderBy(asc(schema.runs.createdAt))
        .limit(1);
      return rows[0] ? mapRun(rows[0]) : null;
    },
    async listResults(runId) {
      const rows = await db.select().from(schema.taskResults).where(eq(schema.taskResults.runId, runId));
      return rows.map(mapResult).sort((a, b) => a.taskIndex - b.taskIndex || a.modelId.localeCompare(b.modelId));
    },
    async claimNext(runId, modelId) {
      const rows = await handle.rows(sql`
        WITH next AS (
          SELECT id FROM task_results
          WHERE run_id = ${runId}
            AND status = 'pending'
            AND (${modelId ?? null}::text IS NULL OR model_id = ${modelId ?? null}::text)
          ORDER BY task_index, model_id
          LIMIT 1
          FOR UPDATE SKIP LOCKED
        )
        UPDATE task_results AS t
        SET status = 'running', started_at = NOW()
        FROM next
        WHERE t.id = next.id
        RETURNING t.*
      `);
      return rows[0] ? mapResultRow(rows[0]) : null;
    },
    async reclaimStale(runId, olderThanMs) {
      await handle.rows(sql`
        UPDATE task_results
        SET status = 'pending', started_at = NULL
        WHERE run_id = ${runId}
          AND status = 'running'
          AND started_at IS NOT NULL
          AND EXTRACT(EPOCH FROM (NOW() - started_at)) * 1000 > ${olderThanMs}
        RETURNING id
      `);
    },
    async saveResult(id, patch) {
      await db
        .update(schema.taskResults)
        .set({
          modelLabel: patch.modelLabel,
          status: patch.status,
          passed: patch.passed,
          failureMode: patch.failureMode,
          explanation: patch.explanation,
          suggestion: patch.suggestion,
          steps: patch.steps,
          latencyMs: patch.latencyMs,
          promptTokens: patch.promptTokens,
          completionTokens: patch.completionTokens,
          checkSource: patch.checkSource,
          usedFallback: patch.usedFallback,
          error: patch.error,
        })
        .where(eq(schema.taskResults.id, id));
    },
    async markRun(id, status, error) {
      const done = status === "complete" || status === "error";
      await db
        .update(schema.runs)
        .set({ status, ...(error !== undefined ? { error } : {}), ...(done ? { completedAt: new Date() } : {}) })
        .where(eq(schema.runs.id, id));
    },
    async bumpRate(key, day) {
      const rows = await handle.rows<{ count: number }>(sql`
        INSERT INTO rate_buckets (bucket_key, day, count)
        VALUES (${key}, ${day}, 1)
        ON CONFLICT (bucket_key, day)
        DO UPDATE SET count = rate_buckets.count + 1
        RETURNING count
      `);
      return Number(rows[0]?.count || 0);
    },
  };
}

export function mapRun(row: typeof schema.runs.$inferSelect): RunRecord {
  return {
    id: row.id,
    createdAt: toIso(row.createdAt),
    specHash: row.specHash,
    specTitle: row.specTitle,
    specVersion: row.specVersion,
    openapi: row.openapi,
    operationCount: row.operationCount,
    trimmed: row.trimmed,
    trimNote: row.trimNote,
    specJson: row.specJson,
    tasks: row.tasks,
    status: row.status as RunStatus,
    cacheKey: row.cacheKey,
    ipHash: row.ipHash,
    notice: row.notice,
    providerMode: row.providerMode as ProviderMode,
    error: row.error,
    workspaceId: row.workspaceId,
    projectId: row.projectId,
    createdBy: row.createdBy,
    trigger: (row.trigger as RunTrigger) || "web",
    label: row.label,
    shareToken: row.shareToken,
    lint: row.lint ?? null,
    completedAt: row.completedAt ? toIso(row.completedAt) : null,
  };
}

function mapResult(row: typeof schema.taskResults.$inferSelect): ResultRecord {
  return {
    id: row.id,
    runId: row.runId,
    modelId: row.modelId,
    modelLabel: row.modelLabel,
    taskIndex: row.taskIndex,
    taskText: row.taskText,
    status: row.status as ResultStatus,
    passed: row.passed,
    failureMode: row.failureMode,
    explanation: row.explanation,
    suggestion: row.suggestion ?? null,
    steps: row.steps || [],
    latencyMs: row.latencyMs,
    promptTokens: row.promptTokens,
    completionTokens: row.completionTokens,
    checkSource: row.checkSource,
    usedFallback: row.usedFallback,
    error: row.error,
    startedAt: row.startedAt ? toIso(row.startedAt) : null,
  };
}

function mapResultRow(row: Record<string, unknown>): ResultRecord {
  return {
    id: String(row.id),
    runId: String(row.run_id),
    modelId: String(row.model_id),
    modelLabel: String(row.model_label),
    taskIndex: Number(row.task_index),
    taskText: String(row.task_text),
    status: String(row.status) as ResultStatus,
    passed: row.passed == null ? null : Boolean(row.passed),
    failureMode: row.failure_mode == null ? null : String(row.failure_mode),
    explanation: row.explanation == null ? null : String(row.explanation),
    suggestion: (parseJson(row.suggestion) as Suggestion | null) ?? null,
    steps: (parseJson(row.steps) as StepRecord[]) || [],
    latencyMs: row.latency_ms == null ? null : Number(row.latency_ms),
    promptTokens: row.prompt_tokens == null ? null : Number(row.prompt_tokens),
    completionTokens: row.completion_tokens == null ? null : Number(row.completion_tokens),
    checkSource: row.check_source == null ? null : String(row.check_source),
    usedFallback: Boolean(row.used_fallback),
    error: row.error == null ? null : String(row.error),
    startedAt: row.started_at ? toIso(row.started_at) : null,
  };
}

function parseJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

export function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}
