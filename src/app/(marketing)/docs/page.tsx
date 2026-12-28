import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/code-block";

export const metadata: Metadata = { title: "Quickstart", description: "Set up your first APIProof project and run it." };

export default function QuickstartPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Quickstart</h1>
      <p>APIProof answers one question for every version of your API: <strong>can AI agents still complete the jobs your users give them?</strong> It takes about ten minutes to go from a spec to a CI gate.</p>

      <h2>1. Create a project</h2>
      <p>
        <Link href="/signup">Create an account</Link>, then choose <strong>New project</strong>. A project is one API. Give it a spec in any of four ways:
      </p>
      <ul>
        <li><strong>Example:</strong> one of nine public specs (Petstore, Stripe, GitHub, Slack and more), with a starter task suite.</li>
        <li><strong>URL:</strong> a public OpenAPI URL. It's fetched again at the start of every run, so the project always tests what you've published.</li>
        <li><strong>Upload</strong> or <strong>paste:</strong> a JSON or YAML document up to 1.5 MB.</li>
      </ul>
      <p>OpenAPI 3.0 and 3.1 are supported. Swagger 2.0 is converted automatically. Specs with more than 40 operations are trimmed per run to the operations most relevant to your tasks.</p>

      <h2>2. Describe the jobs</h2>
      <p>
        Add tasks the way a user would ask an agent, for example <code>Create a customer named &quot;Ada&quot;, then create an invoice for them</code>. <strong>Suggest</strong> drafts tasks from your operations. Read <Link href="/docs/tasks">writing tasks</Link> to make them sharper.
      </p>

      <h2>3. Pick models and run</h2>
      <p>
        Each project chooses which models attempt the suite: Claude, GPT, Gemini, or Groq-hosted open models. The shared models work without setup. Add your own keys under <Link href="/settings/keys">Settings → Model keys</Link> to choose exact model ids or keep usage on your own provider bill.
      </p>
      <p>
        <strong>Create and run</strong> opens the live report. Each model receives your operations as tools and works through the tasks against a stateful mock of your API. Nothing is sent to your real API.
      </p>

      <h2>4. Read the report</h2>
      <ul>
        <li><strong>Results:</strong> a task-by-model matrix, then each attempt with its explanation and full trace of calls, arguments and responses.</li>
        <li><strong>Spec fixes:</strong> failures grouped by the operation that caused them, ranked by how many attempts each fix would address.</li>
        <li><strong>Static checks:</strong> missing summaries, undocumented parameters, ambiguous ids and similar issues in the operations that were tested.</li>
      </ul>
      <p>Change the spec and run again. The report compares itself with the previous run and lists every task that regressed or was fixed.</p>

      <h2>5. Gate pull requests</h2>
      <p>Create a token under <Link href="/settings/tokens">Settings → CI tokens</Link> and add one step to your pipeline:</p>
      <CodeBlock
        title="shell"
        code={`curl -fsSL https://<your-apiproof-host>/cli/apiproof.mjs -o apiproof.mjs
APIPROOF_TOKEN=apf_… APIPROOF_PROJECT=<project-id> \\
  node apiproof.mjs run --spec openapi.yaml --fail-on-regression`}
      />
      <p>
        The <Link href="/docs/ci">CI guide</Link> has a complete GitHub Actions workflow.
      </p>
    </>
  );
}
