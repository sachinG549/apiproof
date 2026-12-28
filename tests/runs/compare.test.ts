import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { createScriptedProvider } from "@/lib/agent/scripted";
import { lintSpec } from "@/lib/lint/rules";
import { runForApi } from "@/lib/runs/api-view";
import { compareReports } from "@/lib/runs/compare";
import { runProject } from "@/lib/runs/project-run";
import { advanceRun } from "@/lib/runs/service";
import { parseSpec } from "@/lib/spec/parse";
import { createProject } from "@/lib/workspace";
import type { PublicReport, PublicResult } from "@/lib/types";
import { testContext } from "../helpers/db";
import { vi } from "vitest";

function result(task: string, modelId: string, passed: boolean | null): PublicResult {
  return {
    id: `${task}-${modelId}`,
    modelId,
    modelLabel: modelId,
    taskIndex: 0,
    taskText: task,
    status: passed == null ? "error" : "done",
    passed,
    failureMode: passed === false ? "wrong_operation" : null,
    explanation: null,
    suggestion: null,
    steps: [],
    latencyMs: null,
    promptTokens: null,
    completionTokens: null,
    checkSource: null,
    usedFallback: false,
    error: null,
  };
}

function report(results: PublicResult[]): PublicReport {
  const scored = results.filter((item) => item.passed != null);
  const passed = scored.filter((item) => item.passed).length;
  return {
    run: {} as PublicReport["run"],
    results,
    summary: { models: [], passRate: scored.length ? Math.round((passed / scored.length) * 100) : null, passed, scored: scored.length, total: results.length },
    lint: [],
  };
}

describe("compareReports", () => {
  it("classifies regressions, fixes, new and removed tasks by text and model", () => {
    const base = report([result("A", "m", true), result("B", "m", false), result("C", "m", true), result("Gone", "m", true)]);
    const head = report([result("  a ", "m", false), result("B", "m", true), result("C", "m", true), result("New", "m", true)]);
    const diff = compareReports(base, head);
    expect(diff.counts.regressed).toBe(1);
    expect(diff.counts.fixed).toBe(1);
    expect(diff.counts.still_passing).toBe(1);
    expect(diff.counts.new).toBe(1);
    expect(diff.counts.removed).toBe(1);
    expect(diff.rows[0].kind).toBe("regressed");
    expect(diff.delta).toBe(75 - 75);
  });

  it("treats unscored attempts as neither regressions nor fixes", () => {
    const diff = compareReports(report([result("A", "m", true)]), report([result("A", "m", null)]));
    expect(diff.counts.regressed).toBe(0);
    expect(diff.counts.unscored).toBe(1);
  });
});

describe("lintSpec", () => {
  it("flags duplicate summaries, missing ids and undocumented parameters", () => {
    const spec = parseSpec({
      openapi: "3.0.3",
      info: { title: "Lint", version: "1" },
      paths: {
        "/a": { get: { summary: "List things", responses: { "200": { description: "ok" } } } },
        "/b": { get: { summary: "List things", operationId: "listB", responses: { "200": { description: "ok" }, "404": { description: "no" } } } },
        "/c/{id}/d/{id2}": {
          get: {
            operationId: "getD",
            summary: "Get d",
            parameters: [
              { name: "id", in: "path", required: true, schema: { type: "string" } },
              { name: "id2", in: "path", required: true, schema: { type: "string" } },
            ],
            responses: { "200": { description: "ok" } },
          },
        },
      },
    });
    const rules = new Set(lintSpec(spec).map((finding) => finding.rule));
    for (const rule of ["duplicate-summary", "missing-operation-id", "undocumented-parameter", "generic-id-parameter", "missing-success-schema", "no-error-responses"]) {
      expect(rules.has(rule)).toBe(true);
    }
  });
});

describe("CI flow", () => {
  it("runs a project, reports against the previous run, and flags regressions", async () => {
    const { handle, store, userId, workspaceId } = await testContext();
    const specText = readFileSync(path.join(process.cwd(), "src/data/templates/petstore.json"), "utf8");
    const project = await createProject(
      handle,
      workspaceId,
      userId,
      { name: "Petstore", specText, tasks: ["Add a pet named DemoDog with status available, then fetch that pet by its id.", "Add a pet named TempPet, then delete that pet."], threshold: 90 },
      "free",
    );
    const providersModule = await import("@/lib/agent/providers");
    const good = createScriptedProvider({ id: "stub" });
    const spy = vi.spyOn(providersModule, "resolveProviders").mockReturnValue([good]);
    try {
      const first = await runProject(handle, project, { trigger: "ci", label: "main" });
      let firstReport = await advanceRun(first.id, store, [good]);
      while (firstReport.run.status !== "complete") firstReport = await advanceRun(first.id, store, [good]);
      expect(firstReport.summary.passRate).toBe(100);

      const bad = createScriptedProvider({ id: "stub", failPattern: /delete/i });
      spy.mockReturnValue([bad]);
      const second = await runProject(handle, project, { trigger: "ci", label: "pr-1", specText: specText.replace('"version":"', '"version":"2-') });
      expect(second.cached).toBe(false);
      let secondReport = await advanceRun(second.id, store, [bad]);
      while (secondReport.run.status !== "complete") secondReport = await advanceRun(second.id, store, [bad]);
      const run = (await store.getRun(second.id))!;
      const view = await runForApi(handle, run, secondReport, project.threshold);
      expect(view.status).toBe("complete");
      expect(view.baseline?.id).toBe(first.id);
      expect(view.passRate).toBe(50);
      expect(view.meetsThreshold).toBe(false);
      expect(view.regressions).toHaveLength(1);
      expect(view.regressions[0].task).toMatch(/delete/);
      expect(view.failures[0].fix?.path).toBeTruthy();
    } finally {
      spy.mockRestore();
    }
  });
});

describe("baseline by branch", () => {
  it("compares a pull request with the target branch, not with another open pull request", async () => {
    const { handle, store, userId, workspaceId } = await testContext();
    const { previousRun } = await import("@/lib/runs/access");
    const { createRun } = await import("@/lib/runs/service");
    const specText = readFileSync(path.join(process.cwd(), "src/data/templates/petstore.json"), "utf8");
    const project = await createProject(handle, workspaceId, userId, { name: "P", specText, tasks: ["Find pets whose status is available."] }, "free");
    const provider = createScriptedProvider({ id: "stub" });
    const make = async (label: string, version: string) => {
      const created = await createRun({
        specText: specText.replace('"version":"', `"version":"${version}-`),
        tasks: project.tasks,
        workspaceId,
        projectId: project.id,
        label,
        providers: [provider],
        store,
        skipQuota: true,
      });
      let report = await advanceRun(created.id, store, [provider]);
      while (report.run.status !== "complete") report = await advanceRun(created.id, store, [provider]);
      await new Promise((resolve) => setTimeout(resolve, 5));
      return (await store.getRun(created.id))!;
    };
    const main = await make("main · 1111111", "a");
    await make("PR #1 · feature-a · 2222222", "b");
    const second = await make("PR #2 · feature-b · 3333333", "c");
    expect((await previousRun(handle, second, "main"))?.id).toBe(main.id);
    expect((await previousRun(handle, second))?.label).toMatch(/PR #1/);
    expect(await previousRun(handle, second, "release")).toBeNull();
  });
});
