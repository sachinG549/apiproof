# APIProof

**Regression tests for how AI agents use your API.**

APIProof gives your OpenAPI operations to Claude, GPT, Gemini and Groq-hosted models as tools and has them complete multi-step tasks against a stateful mock of your API. It scores each attempt from the call log, names the operation that caused each failure and the spec change most likely to fix it, and fails your CI when a spec change makes agents worse.

- **Behavioral, not a linter.** Agent-readiness scores count missing descriptions. APIProof checks whether agents actually finished the job: the right operations, success statuses, literals from the task, and ids carried between calls.
- **Regression-first.** Each project keeps its run history. Every run is compared with the previous one, task by task and model by model.
- **CI-native.** A REST API, workspace tokens, and a zero-dependency CLI that writes a GitHub job summary and exits non-zero on regressions.
- **Private by default.** Workspaces, encrypted bring-your-own model keys, and revocable share links.

See [docs/POSTMORTEM.md](docs/POSTMORTEM.md) for why v1 looks the way it does.

## How a run works

```mermaid
flowchart LR
  A[Spec: upload, paste or URL] --> B[Parse · convert Swagger 2 · trim to 40 relevant ops]
  B --> C[Stateful mock per attempt]
  B --> S[Static checks]
  T[Task suite] --> D
  C --> D[Each model calls operations as tools]
  D --> E[Grade from the call log, or a judge that must cite it]
  E --> F[Report · fixes · compare with previous run · CI gate]
```

Runs are chunked. Each `advance` request scores one pending task per model. In the browser, the report page polls it. In CI, `GET /api/v1/runs/:id` advances the run as it's polled. Claims use `FOR UPDATE SKIP LOCKED`, so concurrent pollers are safe and every request stays inside a serverless time limit.

## Product surface

| Area | Routes |
| --- | --- |
| Marketing | `/`, `/pricing`, `/docs/*`, `/contact`, `/privacy`, `/terms` |
| Auth | `/signup`, `/login`, `/forgot-password`, `/reset-password`, GitHub OAuth (optional) |
| App | `/dashboard`, `/projects/new`, `/projects/:id`, `/projects/:id/edit`, `/projects/:id/runs/:runId`, `/projects/:id/compare` |
| Settings | `/settings` (account), `/settings/workspace` (plan and usage), `/settings/keys` (model keys), `/settings/tokens` (CI tokens) |
| Sharing | `/share/:token` (read-only report), `/r/:id` (pre-account public links keep working) |
| Admin | `/admin`, for addresses in `ADMIN_EMAILS`: usage, plan changes, contact inbox |
| API | `/api/v1/projects`, `POST /api/v1/projects/:id/runs`, `GET /api/v1/runs/:id` |
| CLI | `/cli/apiproof.mjs`, served with the deployment's origin built in. Source: [`cli/apiproof.mjs`](cli/apiproof.mjs). Composite action: [`action.yml`](action.yml) |

## Local development

```bash
npm install
cp .env.example .env.local
npm run dev
```

No external services are needed. Without `DATABASE_URL`, an embedded Postgres (PGlite) is created in `.data/` and migrated automatically. Without email configured, reset links appear on screen. To try runs without a model key, set `ALLOW_STUB_LLM=1`. A scripted agent then runs the tasks, and every report says so. Add a real key (shared in `.env.local`, or per workspace under Settings → Model keys) to measure real models.

```bash
npm run lint
npm run typecheck
npm test        # 46 tests on an in-memory Postgres; no model calls
npm run build
```

## Deploy (Vercel + Neon)

1. Create a Neon database and copy the pooled connection string into `DATABASE_URL`.
2. Run the migrations: `DATABASE_URL=… npm run db:migrate`. This is additive over v0 databases: existing runs are kept and stay reachable at `/r/:id`.
3. In Vercel, import the repository and set `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `APP_SECRET`, at least one model key, `RESEND_API_KEY` with `EMAIL_FROM`, and `ADMIN_EMAILS`. GitHub OAuth is optional.
4. Deploy. Production refuses to start without `DATABASE_URL`, and model keys can't be saved without `APP_SECRET`.

## Plans

Limits live in `src/lib/config.ts` (overridable with `FREE_MONTHLY_RUNS` and `TEAM_MONTHLY_RUNS`). The pricing page and the enforcement read the same values. There's no self-serve checkout: Team and Enterprise route to the contact form, and an admin sets the workspace plan in `/admin`.

## Layout

```
src/lib/spec      parse, Swagger 2 conversion, SSRF-safe fetch, trimming
src/lib/mock      stateful mock API
src/lib/agent     agent loop, providers (Claude via @anthropic-ai/sdk, OpenAI, Gemini, Groq), tool shaping
src/lib/checks    deterministic grading, evidence-checked judge, fix suggestions
src/lib/lint      static checks
src/lib/runs      run lifecycle, comparison, access, API view
src/lib/auth      scrypt passwords, DB sessions, reset tokens, AES-GCM secrets
src/lib/db        Drizzle schema, Neon and PGlite clients, migration runner
src/app           marketing, auth, app, settings, admin, API routes
cli/              zero-dependency CLI
```

## License

MIT. Copyright 2026 Sachin Gautam.
