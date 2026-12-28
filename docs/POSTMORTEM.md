# APIProof v0 postmortem

**Scope:** commits `c827a24` to `37f8038` on `main`, the public demo at apiproof-xi.vercel.app.
**Outcome:** the engine was sound. The product around it gave nobody a reason to come back.

## What v0 was

An anonymous, one-shot web page. You pasted an OpenAPI document and 3 to 10 tasks. APIProof built a stateful mock from the spec, gave the operations to two free-tier models (Groq `gpt-oss-120b` and Gemini Flash-Lite) as tools, and scored each task. Most tasks were scored from the call log. Vague ones went to an LLM judge that had to quote the log. The output was a public report at `/r/<id>`.

## What worked (kept in v1)

| Piece | Why it is worth keeping |
| --- | --- |
| Stateful mock (`lib/mock/server.ts`) | POST creates, GET returns it, missing auth gives 401, missing fields give 400. Multi-step tasks can be checked without touching a real API. |
| Deterministic grading (`lib/checks/evaluate.ts`) | It checks the operation chosen, success status, literals from the task, and that ids carry from one call to the next. Most results don't depend on an LLM's opinion. |
| Judge with required evidence | A judge pass that doesn't quote the call log is thrown out. That stops the judge from grading the agent's own claims. |
| Chunked execution (`advance`) | One task per model per request. Long runs fit inside serverless time limits. `FOR UPDATE SKIP LOCKED` makes concurrent pollers safe. |
| Spec handling | Swagger 2 conversion, SSRF-safe URL fetch, task-aware trimming of large specs, and compaction. |
| Test suite | 28 tests, including an end-to-end Petstore run with a scripted agent. |

## What failed

1. **No retention loop.** There were no accounts, no projects, no history, and no re-runs. A spec author tests once and never learns whether a later change helped or hurt. The value of measuring agent success comes from **change over time**, and v0 had no notion of time.
2. **Wrong models.** It tested free-tier models chosen to fit a hobby budget. The agents that actually call customers' APIs run on Claude, GPT and Gemini Pro-class models. A pass rate on `gpt-oss-20b` doesn't say much about those.
3. **No CI path.** Research (below) puts the real pain at *regressions*: a small edit to a tool description quietly drops agent success. That gets caught in a pipeline, not on a web form. v0 had no API, no tokens and no exit code.
4. **Everything was public.** Every report could be read by anyone with the id. Companies won't paste unreleased specs into that.
5. **Demo-grade limits.** 8 runs per IP per day is a demo throttle, not a plan. There was no way to pay for more or to bring your own model key.
6. **Copy written as disclaimers.** The landing page and reports spent most of their words on what the tool is *not* ("not a measurement", "not a fault in your API", "no real calls are made"). People came away knowing the caveats but not the value.
7. **Internal metrics in public.** `/stats` showed run counts and feedback rates to any visitor.
8. **Surface area that didn't pay for itself.** There was a hand-written "sample report" (`/example`), a stub agent that showed up in user-facing flows, a yes/no feedback widget, and a gallery that sat at "Not run yet" until someone seeded it.

## The market, December 2026

- **Static "agent-readiness" scoring is crowded and free.** openapi-agent-check, agent-ready, agent-ready-score, Latitude 10 and vrsai all return a 0–100 lint score from a spec. Being yet another linter is not a business.
- **Behavioral evaluation is the gap.** GitHub's write-up on offline evaluation of the GitHub MCP Server describes exactly this problem. Small description edits shift tool selection a lot across models. They built an internal pipeline to catch it, and it only covers *single* tool calls. No public product covers multi-step, cross-model task success in CI.
- **Spec quality is the bottleneck for MCP.** OpenAPI-to-MCP generators (Speakeasy and others) have made code generation cheap. The AutoMCP research points out that the bottleneck has moved to specification quality, which is what APIProof measures.

## v1 positioning

> **Regression tests for how AI agents use your API.**
> Write the tasks once. Every spec change runs them across the models your customers use, against a stateful mock, in CI. You see what broke, which operation caused it, and the edit that fixes it.

## Decisions for v1

| Decision | Reason |
| --- | --- |
| Accounts and workspaces; projects own a spec, a task suite and run history | Measurements become comparable over time |
| Reports are private by default; sharing is an explicit toggle with an unguessable link | Unreleased specs |
| Claude and OpenAI providers; workspace-level BYO keys, encrypted at rest | Test the models that matter; cost scales with the customer |
| `/api/v1` with workspace API tokens, a zero-dependency CLI and a GitHub Action with pass-rate and regression gates | CI is where regressions get caught |
| Run-to-run comparison (fixed / regressed / still failing) | The core value after the first run |
| Static spec checks shown next to behavioral results | Cheap, immediate context for *why* an agent failed. It complements the runs and is not the product. |
| Monthly run quotas per plan instead of per-IP caps | A real plan model |
| Cut: `/stats` (moved to admin), `/example`, sample report, feedback widget, public gallery, user-facing stub agent | They didn't serve the job |
| Engine files left in place | They are tested and correct. Moving them only adds risk. |
