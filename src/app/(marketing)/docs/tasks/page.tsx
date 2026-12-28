import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Writing tasks and grading" };

export default function TasksDocPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Writing tasks and grading</h1>
      <p>A task is one job a user would hand an agent. Good tasks make results meaningful. Vague ones make them noisy.</p>

      <h2>What makes a good task</h2>
      <ul>
        <li><strong>Use your users' words, not your endpoint names.</strong> Write <code>Cancel my most recent order</code>, not <code>Call DELETE /orders/{"{id}"}</code>. If agents can only succeed when told the path, that's what you're testing for.</li>
        <li><strong>Chain steps with &quot;then&quot;.</strong> <code>Create a project, then add a member to it</code> is graded as two stages. Each stage must succeed, and the id from the first must be used in the second.</li>
        <li><strong>Quote literal values.</strong> Values in quotes, or after &quot;named&quot;, &quot;titled&quot; or &quot;called&quot;, must show up in a request. <code>Create a tag named &quot;urgent&quot;</code> fails if the agent sends a different name.</li>
        <li><strong>Cover the hand-offs.</strong> Most agent failures happen between calls: an id that's never carried over, or a parent that's never created. Tasks that span two or three operations find the most problems.</li>
        <li><strong>One job per task.</strong> Five unrelated actions in one sentence produce a single, hard-to-read result.</li>
      </ul>

      <h2>The mock</h2>
      <p>
        Every attempt runs against a fresh, stateful mock built from the spec. A POST to a collection stores the resource and returns it with a generated id. GET, PUT, PATCH and DELETE on the item path read or change what was stored. Responses are shaped by your response schemas and examples. The mock enforces:
      </p>
      <ul>
        <li>Required path, query and body parameters (400 with a clear message).</li>
        <li>Credentials when the operation declares security (401). Any non-empty value is accepted, because the check is whether the agent sent one.</li>
        <li>Request body types and required fields against the schema (400).</li>
        <li>Existence of the resource an id refers to (404).</li>
      </ul>

      <h2>How an attempt is graded</h2>
      <p>For each task, APIProof first works out which operations the task needs. When it can do that confidently, grading is deterministic and uses the call log alone:</p>
      <ol>
        <li>Each expected operation was called and returned a 2xx status.</li>
        <li>Ids used in later calls appeared in earlier responses (or in the task itself).</li>
        <li>Quoted literals from the task appear in the requests.</li>
      </ol>
      <p>
        When the task is too open-ended to map to operations, a judge model decides. It has to cite exact lines from the call log as evidence. A pass without a verifiable quote is recorded as a failure, so the judge can't pass a task on the agent's word.
      </p>

      <h2>Unscored attempts</h2>
      <p>
        If a model provider rate-limits, times out or is overloaded, the attempt is marked <strong>unscored</strong>. It's left out of the pass rate and doesn't count as a regression. The report shows the reason. Adding your own model key under <Link href="/settings/keys">Settings</Link> usually removes rate-limit gaps.
      </p>

      <h2>Caching</h2>
      <p>A run with exactly the same spec, task suite and models as an earlier fully scored run returns that report immediately and uses no quota. Change any one of them and a fresh run starts.</p>
    </>
  );
}
