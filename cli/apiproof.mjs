#!/usr/bin/env node
// APIProof CLI. Zero dependencies, Node 18+.
// Starts a run of a project's task suite, waits for it, prints the result,
// and exits non-zero when the pass rate is under the threshold or a task regressed.

import { appendFileSync, readFileSync } from "node:fs";

const DEFAULT_URL = "__APIPROOF_URL__";
const VERSION = "1.0.0";

const HELP = `APIProof CLI ${VERSION}

Usage:
  node apiproof.mjs run [options]
  node apiproof.mjs status <run-id> [options]
  node apiproof.mjs projects

Options:
  --spec <file>           Spec to test (JSON or YAML). Default: the project's saved spec or spec URL.
  --project <id>          Project id. Default: $APIPROOF_PROJECT.
  --label <text>          Run label shown in reports. Default: branch@sha in GitHub Actions.
  --threshold <0-100>     Fail below this pass rate. Default: the project's threshold.
  --fail-on-regression    Fail if any task passed in the baseline run and fails now.
  --baseline <ref>        Compare with the latest run labelled with this branch.
                          Default: the PR target branch ($GITHUB_BASE_REF), else the previous run.
  --timeout <minutes>     Give up waiting after this long. Default: 20.
  --url <origin>          APIProof origin. Default: $APIPROOF_URL${DEFAULT_URL.startsWith("__") ? "" : ` or ${DEFAULT_URL}`}.
  --json                  Print the final result as JSON.

Environment:
  APIPROOF_TOKEN          Workspace CI token (apf_…). Required.

Exit codes:
  0  passed   1  failed the gate   2  usage, auth or network error`;

function parseArgs(argv) {
  const args = { _: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) {
      args._.push(item);
      continue;
    }
    const key = item.slice(2);
    if (["fail-on-regression", "json", "help"].includes(key)) args[key] = true;
    else args[key] = argv[++index];
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const command = args._[0];
const base = (args.url || process.env.APIPROOF_URL || (DEFAULT_URL.startsWith("__") ? "" : DEFAULT_URL)).replace(/\/$/, "");
const token = process.env.APIPROOF_TOKEN;
const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code, text) => (color ? `\u001b[${code}m${text}\u001b[0m` : text);
const red = (text) => paint(31, text);
const green = (text) => paint(32, text);
const dim = (text) => paint(2, text);
const bold = (text) => paint(1, text);

function die(message) {
  console.error(red(`error: ${message}`));
  process.exit(2);
}

async function api(path, init = {}) {
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      ...init,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": `apiproof-cli/${VERSION}`, ...(init.headers || {}) },
      signal: AbortSignal.timeout(90_000),
    });
  } catch (error) {
    return { ok: false, status: 0, body: { error: `Could not reach ${base}: ${error.message}` } };
  }
  const body = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body };
}

function defaultLabel() {
  const env = process.env;
  if (env.GITHUB_ACTIONS) {
    const ref = env.GITHUB_HEAD_REF || env.GITHUB_REF_NAME || "";
    const sha = (env.GITHUB_SHA || "").slice(0, 7);
    const pr = env.GITHUB_EVENT_NAME === "pull_request" && env.GITHUB_REF ? env.GITHUB_REF.match(/refs\/pull\/(\d+)/)?.[1] : null;
    return [pr ? `PR #${pr}` : null, ref, sha].filter(Boolean).join(" · ");
  }
  if (env.CI_COMMIT_SHORT_SHA) return [env.CI_COMMIT_REF_NAME, env.CI_COMMIT_SHORT_SHA].filter(Boolean).join(" · ");
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(runId, timeoutMinutes, baseline) {
  const query = baseline ? `?baseline=${encodeURIComponent(baseline)}` : "";
  const deadline = Date.now() + timeoutMinutes * 60_000;
  let last = "";
  let failures = 0;
  while (Date.now() < deadline) {
    const { ok, status, body } = await api(`/api/v1/runs/${runId}${query}`);
    if (!ok) {
      if (status === 401 || status === 404) die(body.error || `HTTP ${status}`);
      failures += 1;
      if (failures >= 5) die(body.error || `HTTP ${status}`);
      await sleep(3000 * failures);
      continue;
    }
    failures = 0;
    if (body.status === "complete") return body;
    const line = `  scoring ${body.progress.done}/${body.progress.total} attempts`;
    if (line !== last) {
      console.log(dim(line));
      last = line;
    }
    await sleep(1000);
  }
  die(`Timed out after ${timeoutMinutes} minutes. The run continues on the server.`);
}

function summarize(run, threshold, failOnRegression) {
  const reasons = [];
  if (threshold != null && run.passRate != null && run.passRate < threshold) reasons.push(`pass rate ${run.passRate}% is below the ${threshold}% threshold`);
  if (threshold != null && run.passRate == null) reasons.push("no attempt could be scored");
  if (failOnRegression && run.regressions.length) reasons.push(`${run.regressions.length} ${run.regressions.length === 1 ? "task" : "tasks"} regressed`);
  return reasons;
}

function printRun(run, threshold, reasons) {
  console.log("");
  console.log(`${bold(run.spec.title)} ${dim(`v${run.spec.version} · ${run.spec.operations} operations`)}`);
  const rate = run.passRate == null ? "—" : `${run.passRate}%`;
  const delta = run.baseline?.passRate != null && run.passRate != null ? run.passRate - run.baseline.passRate : null;
  console.log(`Pass rate ${bold(rate)} (${run.passed}/${run.scored})${threshold != null ? dim(`  threshold ${threshold}%`) : ""}${delta != null ? `  ${delta < 0 ? red(`${delta} pts`) : delta > 0 ? green(`+${delta} pts`) : dim("±0 pts")} vs previous` : ""}`);
  for (const model of run.models) {
    const decided = model.passed + model.failed;
    console.log(dim(`  ${model.label.padEnd(36)} ${decided ? Math.round((model.passed / decided) * 100) : "—"}%  ${model.passed}/${decided}${model.unscored ? `  ${model.unscored} unscored` : ""}`));
  }
  if (run.regressions.length) {
    console.log(`\n${red(bold(`Regressions (${run.regressions.length})`))}`);
    for (const item of run.regressions) console.log(`  ${red("✗")} ${item.task} ${dim(`[${item.model}]`)}${item.explanation ? `\n    ${dim(item.explanation)}` : ""}`);
  }
  if (run.fixed.length) {
    console.log(`\n${green(bold(`Fixed (${run.fixed.length})`))}`);
    for (const item of run.fixed) console.log(`  ${green("✓")} ${item.task} ${dim(`[${item.model}]`)}`);
  }
  const fixes = new Map();
  for (const failure of run.failures) {
    if (!failure.fix) continue;
    const key = `${failure.fix.method} ${failure.fix.path}: ${failure.fix.title}`;
    fixes.set(key, (fixes.get(key) || 0) + 1);
  }
  if (fixes.size) {
    console.log(`\n${bold("Suggested spec fixes")}`);
    for (const [key, count] of [...fixes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5)) console.log(`  • ${key} ${dim(`(${count})`)}`);
  }
  console.log(`\nReport: ${run.url}`);
  console.log(reasons.length ? red(bold(`\nFAILED: ${reasons.join("; ")}`)) : green(bold("\nPASSED")));
}

function stepSummary(run, threshold, reasons) {
  const file = process.env.GITHUB_STEP_SUMMARY;
  if (!file) return;
  const rate = run.passRate == null ? "—" : `${run.passRate}%`;
  const delta = run.baseline?.passRate != null && run.passRate != null ? run.passRate - run.baseline.passRate : null;
  const lines = [
    `## ${reasons.length ? "❌" : "✅"} APIProof: ${run.spec.title}`,
    "",
    `**Pass rate ${rate}** (${run.passed}/${run.scored} attempts)${threshold != null ? ` · threshold ${threshold}%` : ""}${delta != null ? ` · ${delta > 0 ? "+" : ""}${delta} pts vs previous run` : ""}`,
    "",
    "| Model | Pass rate | Passed | Unscored |",
    "| --- | --- | --- | --- |",
    ...run.models.map((model) => {
      const decided = model.passed + model.failed;
      return `| ${model.label} | ${decided ? Math.round((model.passed / decided) * 100) : "—"}% | ${model.passed}/${decided} | ${model.unscored} |`;
    }),
  ];
  if (run.regressions.length) {
    lines.push("", `### Regressions (${run.regressions.length})`, "", ...run.regressions.map((item) => `- **${item.task}** · ${item.model}${item.explanation ? `: ${item.explanation}` : ""}`));
  }
  if (run.fixed.length) lines.push("", `### Fixed (${run.fixed.length})`, "", ...run.fixed.map((item) => `- ${item.task} · ${item.model}`));
  if (reasons.length) lines.push("", `**Failed:** ${reasons.join("; ")}`);
  lines.push("", `[Open the full report](${run.url})`, "");
  try {
    appendFileSync(file, lines.join("\n"));
  } catch {
    // Not fatal: the console output still has everything.
  }
}

async function main() {
  if (args.help || !command) {
    console.log(HELP);
    process.exit(args.help ? 0 : 2);
  }
  if (!base) die("Set APIPROOF_URL (or pass --url) to your APIProof origin, for example https://apiproof.example.com.");
  if (!token) die("Set APIPROOF_TOKEN to a workspace CI token. Create one under Settings → CI tokens.");

  if (command === "projects") {
    const { ok, status, body } = await api("/api/v1/projects");
    if (!ok) die(body.error || `HTTP ${status}`);
    for (const project of body.projects) console.log(`${project.id}  ${project.name}  ${dim(`${project.tasks} tasks · threshold ${project.threshold}%`)}`);
    return;
  }

  const timeout = Number(args.timeout || 20);
  const failOnRegression = Boolean(args["fail-on-regression"]);

  let runId;
  if (command === "status") {
    runId = args._[1];
    if (!runId) die("Pass a run id: node apiproof.mjs status <run-id>");
  } else if (command === "run") {
    const project = args.project || process.env.APIPROOF_PROJECT;
    if (!project) die("Pass --project <id> or set APIPROOF_PROJECT.");
    const payload = { label: args.label || defaultLabel() || undefined };
    if (args.spec) {
      try {
        payload.spec = readFileSync(args.spec, "utf8");
      } catch (error) {
        die(`Could not read ${args.spec}: ${error.message}`);
      }
    }
    console.log(dim(`Starting run on ${base} for project ${project}…`));
    const { ok, status, body } = await api(`/api/v1/projects/${encodeURIComponent(project)}/runs`, { method: "POST", body: JSON.stringify(payload) });
    if (!ok) die(body.error || `HTTP ${status}`);
    runId = body.id;
    console.log(body.cached ? dim("Identical spec, suite and models as an earlier run: using that report.") : dim(`Run ${runId} started: ${body.url}`));
  } else {
    die(`Unknown command "${command}". Run with --help.`);
  }

  const baseline = args.baseline || process.env.GITHUB_BASE_REF || process.env.CI_MERGE_REQUEST_TARGET_BRANCH_NAME || null;
  if (baseline) console.log(dim(`Baseline: latest run on ${baseline}`));
  const run = await waitFor(runId, timeout, baseline);
  const threshold = args.threshold != null ? Number(args.threshold) : run.threshold;
  const reasons = summarize(run, threshold, failOnRegression);
  if (args.json) console.log(JSON.stringify({ ...run, gate: { threshold, failOnRegression, passed: reasons.length === 0, reasons } }, null, 2));
  else printRun(run, threshold, reasons);
  stepSummary(run, threshold, reasons);
  process.exit(reasons.length ? 1 : 0);
}

main().catch((error) => die(error?.message || String(error)));
