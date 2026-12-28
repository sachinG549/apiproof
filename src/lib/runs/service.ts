import { getConfig, planFor } from "@/lib/config";
import { UserError } from "@/lib/errors";
import { getStore, type ResultRecord, type RunRecord, type RunTrigger, type Store } from "@/lib/db/store";
import { providerNotice, resolveProviders, type LlmProvider } from "@/lib/agent/providers";
import { runTask } from "@/lib/agent/run-task";
import { lintSpec } from "@/lib/lint/rules";
import { freezeSpec } from "@/lib/spec/compact";
import { parseSpec } from "@/lib/spec/parse";
import { limitOperations } from "@/lib/spec/trim";
import type { ModelSummary, ParsedSpec, PublicReport, TaskRunResult } from "@/lib/types";
import { dayKey, newId, sha256, stableStringify } from "@/lib/util";
import { getWorkspace, loadWorkspaceKeys, runsThisMonth } from "@/lib/workspace";

/** Bump when scoring or the tool payload changes, so old reports are not reused. */
export const SCORING_VERSION = "2026-12-28-product-v1";

export type CreateRunInput = {
  specText: string;
  tasks: string[];
  workspaceId: string;
  projectId?: string | null;
  userId?: string | null;
  trigger?: RunTrigger;
  label?: string | null;
  /** Provider ids the project selected. Empty means every configured one. */
  models?: string[];
  store?: Store;
  providers?: LlmProvider[];
  skipQuota?: boolean;
  bypassCache?: boolean;
};

export async function createRun(input: CreateRunInput): Promise<{ id: string; cached: boolean }> {
  const config = getConfig();
  if (input.specText.length > config.maxSpecBytes) {
    throw new UserError(`That spec is larger than the ${Math.round(config.maxSpecBytes / 1000)} KB limit.`, 413);
  }
  const store = input.store || (await getStore());
  const workspace = await getWorkspace(store.handle, input.workspaceId);
  if (!workspace) throw new UserError("That workspace does not exist.", 404);
  const plan = planFor(workspace.plan);
  const tasks = normalizeTasks(input.tasks, plan.maxTasks);
  const limited = limitOperations(parseSpec(input.specText), tasks, config.maxOperations);
  const lint = lintSpec(limited);
  const parsed = freezeSpec(limited);

  const providers =
    input.providers?.length
      ? input.providers
      : resolveProviders({ workspaceKeys: await loadWorkspaceKeys(store.handle, input.workspaceId), selected: input.models });
  if (!providers.length) {
    throw new UserError(
      input.models?.length
        ? "None of the models this project selected have a key. Add one in Settings → Model keys, or change the project's models."
        : "No model is configured. Add a model API key in Settings → Model keys.",
      400,
    );
  }

  const cacheKey = sha256(
    [
      SCORING_VERSION,
      input.workspaceId,
      input.projectId || "",
      stableStringify(parsed.document),
      tasks.map((task) => task.replace(/\s+/g, " ").toLowerCase()).join("\n"),
      providers.map((provider) => `${provider.id}:${provider.model}`).sort().join(","),
    ].join("\n---\n"),
  );
  if (!input.bypassCache) {
    const cached = await store.findCached(cacheKey);
    if (cached && (await cacheIsUsable(store, cached.id))) return { id: cached.id, cached: true };
  }

  if (!input.skipQuota) {
    const used = await runsThisMonth(store.handle, input.workspaceId);
    if (used >= plan.monthlyRuns) {
      throw new UserError(`This workspace has used all ${plan.monthlyRuns} runs in the ${plan.name} plan this month. Contact us to raise the limit.`, 429);
    }
    if (providers.some((provider) => provider.source === "platform")) {
      const global = await store.bumpRate("global", dayKey());
      if (global > config.rateLimitGlobal) {
        throw new UserError("Shared model capacity is used up for today. Add your own model key in Settings to keep running.", 429);
      }
    }
  }

  const id = newId();
  const notice = [providerNotice(providers), parsed.trimNote].filter(Boolean).join(" ");
  const run: RunRecord = {
    id,
    createdAt: new Date().toISOString(),
    specHash: sha256(stableStringify(parsed.document)),
    specTitle: parsed.title,
    specVersion: parsed.version,
    openapi: parsed.openapi,
    operationCount: parsed.operations.length,
    trimmed: Boolean(parsed.trimmedFrom),
    trimNote: parsed.trimNote || null,
    specJson: parsed.document,
    tasks,
    status: "pending",
    cacheKey,
    ipHash: null,
    notice: notice || null,
    providerMode: providers.some((provider) => provider.kind === "stub") ? "stub" : "live",
    error: null,
    workspaceId: input.workspaceId,
    projectId: input.projectId || null,
    createdBy: input.userId || null,
    trigger: input.trigger || "web",
    label: input.label?.trim().slice(0, 120) || null,
    shareToken: null,
    lint,
    completedAt: null,
  };
  const results: ResultRecord[] = [];
  for (const provider of providers) {
    tasks.forEach((task, taskIndex) => {
      results.push({
        id: newId(),
        runId: id,
        modelId: provider.id,
        modelLabel: provider.label,
        taskIndex,
        taskText: task,
        status: "pending",
        passed: null,
        failureMode: null,
        explanation: null,
        suggestion: null,
        steps: [],
        latencyMs: null,
        promptTokens: null,
        completionTokens: null,
        checkSource: null,
        usedFallback: false,
        error: null,
        startedAt: null,
      });
    });
  }
  await store.createRun(run, results);
  return { id, cached: false };
}

/** Scores one pending task per model. Callers poll this until the run completes. */
export async function advanceRun(id: string, store?: Store, providers?: LlmProvider[]): Promise<PublicReport> {
  const db = store || (await getStore());
  const run = await db.getRun(id);
  if (!run) throw new UserError("That run does not exist.", 404);
  if (run.status === "complete" || run.status === "error") return toReport(run, await db.listResults(id));
  await db.reclaimStale(id, 120_000);
  if (run.status === "pending") await db.markRun(id, "running");
  const available = providers || resolveProviders({ workspaceKeys: await loadWorkspaceKeys(db.handle, run.workspaceId) });
  const byId = new Map(available.map((provider) => [provider.id, provider]));
  const claimed: ResultRecord[] = [];
  const modelIds = [...new Set((await db.listResults(id)).map((result) => result.modelId))];
  for (const modelId of modelIds) {
    const next = await db.claimNext(id, modelId);
    if (next) claimed.push(next);
  }
  const spec = parseSpec(run.specJson);
  await Promise.all(claimed.map((result) => executeClaim(db, spec, result, byId.get(result.modelId))));
  const results = await db.listResults(id);
  if (results.every((result) => result.status === "done" || result.status === "error")) await db.markRun(id, "complete");
  const fresh = await db.getRun(id);
  return toReport(fresh || run, results);
}

async function executeClaim(store: Store, spec: ParsedSpec, result: ResultRecord, provider?: LlmProvider): Promise<void> {
  if (!provider) {
    await store.saveResult(result.id, {
      status: "error",
      passed: null,
      explanation: `${result.modelLabel} no longer has a key in this workspace, so this task was not scored.`,
      error: "Model key removed",
      checkSource: "unscored",
    });
    return;
  }
  const outcome: TaskRunResult = await runTask({ spec, task: result.taskText, provider });
  await store.saveResult(result.id, {
    status: outcome.status,
    modelLabel: outcome.modelLabel,
    passed: outcome.passed,
    failureMode: outcome.failureMode,
    explanation: outcome.explanation,
    suggestion: outcome.suggestion,
    steps: outcome.steps,
    latencyMs: outcome.latencyMs,
    promptTokens: outcome.promptTokens,
    completionTokens: outcome.completionTokens,
    checkSource: outcome.checkSource,
    usedFallback: outcome.usedFallback,
    error: outcome.error || null,
  });
}

export async function getReport(id: string, store?: Store): Promise<{ run: RunRecord; report: PublicReport } | null> {
  const db = store || (await getStore());
  const run = await db.getRun(id);
  if (!run) return null;
  return { run, report: toReport(run, await db.listResults(id)) };
}

export function normalizeTasks(tasks: unknown, maxTasks: number): string[] {
  const config = getConfig();
  if (!Array.isArray(tasks)) throw new UserError("Add at least one task.");
  const clean = tasks.map((task) => String(task ?? "").trim()).filter(Boolean);
  if (clean.length < config.minTasks) throw new UserError("Add at least one task before running.");
  if (clean.length > maxTasks) throw new UserError(`Your plan allows up to ${maxTasks} tasks per run.`);
  if (clean.some((task) => task.length > config.maxTaskChars)) throw new UserError(`Each task must be ${config.maxTaskChars} characters or fewer.`);
  return clean;
}

async function cacheIsUsable(store: Store, runId: string): Promise<boolean> {
  const results = await store.listResults(runId);
  return results.length > 0 && results.every((result) => result.status === "done" && result.passed !== null);
}

export function toReport(run: RunRecord, results: ResultRecord[], cached = false): PublicReport {
  const models = [...new Map(results.map((result) => [result.modelId, result.modelLabel])).entries()];
  const scored = results.filter((result) => result.passed != null);
  const passed = scored.filter((result) => result.passed).length;
  return {
    run: {
      id: run.id,
      createdAt: run.createdAt,
      completedAt: run.completedAt,
      specTitle: run.specTitle,
      specVersion: run.specVersion,
      openapi: run.openapi,
      operationCount: run.operationCount,
      trimmed: run.trimmed,
      trimNote: run.trimNote,
      tasks: run.tasks,
      status: run.status,
      notice: run.notice,
      providerMode: run.providerMode,
      cached,
      projectId: run.projectId,
      trigger: run.trigger,
      label: run.label,
      shared: Boolean(run.shareToken),
    },
    results: results.map((result) => ({
      id: result.id,
      modelId: result.modelId,
      modelLabel: result.modelLabel,
      taskIndex: result.taskIndex,
      taskText: result.taskText,
      status: result.status,
      passed: result.passed,
      failureMode: result.failureMode,
      explanation: result.explanation,
      suggestion: result.suggestion,
      steps: result.steps,
      latencyMs: result.latencyMs,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      checkSource: result.checkSource,
      usedFallback: result.usedFallback,
      error: result.error,
    })),
    summary: {
      models: models.map(([modelId, label]) => summarize(modelId, label, results)),
      passRate: scored.length ? Math.round((passed / scored.length) * 100) : null,
      passed,
      scored: scored.length,
      total: results.length,
    },
    lint: run.lint || [],
  };
}

function summarize(modelId: string, fallbackLabel: string, results: ResultRecord[]): ModelSummary {
  const rows = results.filter((result) => result.modelId === modelId);
  const scored = rows.filter((result) => result.passed != null);
  const latencies = rows.map((result) => result.latencyMs).filter((value): value is number => value != null);
  return {
    modelId,
    modelLabel: rows.find((result) => result.modelLabel)?.modelLabel || fallbackLabel,
    passed: rows.filter((result) => result.passed === true).length,
    failed: rows.filter((result) => result.passed === false).length,
    unscored: rows.length - scored.length,
    total: rows.length,
    promptTokens: rows.reduce((sum, result) => sum + (result.promptTokens || 0), 0),
    completionTokens: rows.reduce((sum, result) => sum + (result.completionTokens || 0), 0),
    avgLatencyMs: latencies.length ? Math.round(latencies.reduce((sum, value) => sum + value, 0) / latencies.length) : null,
  };
}
