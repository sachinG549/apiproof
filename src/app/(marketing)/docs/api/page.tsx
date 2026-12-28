import type { Metadata } from "next";
import { CodeBlock } from "@/components/code-block";
import { getConfig } from "@/lib/config";

export const metadata: Metadata = { title: "REST API" };

export default function ApiDocPage() {
  const site = getConfig().siteUrl;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">REST API</h1>
      <p>
        The API covers everything the CLI does. Every request needs a workspace CI token in the <code>Authorization</code> header. Tokens are scoped to one workspace and can be revoked at any time.
      </p>
      <CodeBlock title="header" code={`Authorization: Bearer apf_…`} />
      <p>Errors return a non-2xx status and a JSON body of the form <code>{`{"error": "message"}`}</code>.</p>

      <h2>List projects</h2>
      <CodeBlock title="request" code={`curl ${site}/api/v1/projects -H "Authorization: Bearer $APIPROOF_TOKEN"`} />
      <CodeBlock
        title="200 response"
        language="json"
        code={`{
  "projects": [
    { "id": "Vb3k…", "name": "Billing API", "threshold": 80, "tasks": 6,
      "models": ["anthropic", "openai"], "specUrl": null, "updatedAt": "2026-12-28T10:12:00.000Z" }
  ]
}`}
      />

      <h2>Start a run</h2>
      <p>
        <code>POST /api/v1/projects/:id/runs</code>. Every field is optional. Without <code>spec</code>, the project's saved document (or spec URL) is used. Without <code>tasks</code>, the project's suite is used.
      </p>
      <CodeBlock
        title="request"
        code={`curl -X POST ${site}/api/v1/projects/$APIPROOF_PROJECT/runs \\
  -H "Authorization: Bearer $APIPROOF_TOKEN" \\
  -H "Content-Type: application/json" \\
  -d "$(jq -n --rawfile spec openapi.yaml '{spec: $spec, label: "pr-482"}')"`}
      />
      <CodeBlock
        title="201 response (200 when served from cache)"
        language="json"
        code={`{
  "id": "r8Qm…",
  "cached": false,
  "url": "${site}/projects/Vb3k…/runs/r8Qm…",
  "statusUrl": "${site}/api/v1/runs/r8Qm…"
}`}
      />

      <h2>Get run status</h2>
      <p>
        <code>GET /api/v1/runs/:id</code>. <strong>Polling drives execution:</strong> while a run is pending, each request scores the next task for every model before responding. Poll until <code>status</code> is <code>complete</code>. Concurrent pollers are safe.
      </p>
      <CodeBlock
        title="200 response"
        language="json"
        code={`{
  "id": "r8Qm…",
  "status": "complete",
  "label": "pr-482",
  "progress": { "done": 12, "total": 12 },
  "spec": { "title": "Billing API", "version": "2.3.0", "operations": 18, "trimmed": false },
  "passRate": 75, "passed": 9, "scored": 12,
  "threshold": 80, "meetsThreshold": false,
  "models": [{ "id": "anthropic", "label": "Claude · claude-opus-5-5", "passed": 5, "failed": 1, "unscored": 0 }],
  "baseline": { "id": "p2Lx…", "passRate": 92, "label": "main · 1f0c2aa", "createdAt": "…" },
  "regressions": [{ "task": "Create an invoice for the new customer", "model": "GPT · gpt-5",
                    "failureMode": "unclear_id_linkage", "explanation": "…" }],
  "fixed": [],
  "failures": [{ "task": "…", "model": "…", "failureMode": "…", "explanation": "…",
                 "fix": { "method": "POST", "path": "/invoices", "title": "…", "detail": "…" } }],
  "lintFindings": 7,
  "url": "${site}/projects/Vb3k…/runs/r8Qm…"
}`}
      />
      <p>
        <code>baseline</code> is the latest completed run of the same project before this one. Add <code>?baseline=main</code> to compare only with runs whose label is <code>main</code> or starts with <code>main · </code>. <code>regressions</code> and <code>fixed</code> compare against it, matching results by task text and model.
      </p>

      <h2>Limits</h2>
      <ul>
        <li>Spec size: 1.5 MB. Specs over 40 operations are trimmed per run to the most relevant operations.</li>
        <li>Runs per month and tasks per suite depend on the plan. Over the limit, starting a run returns <code>429</code>.</li>
        <li>Unknown project or run ids, or ids from another workspace, return <code>404</code>.</li>
      </ul>
    </>
  );
}
