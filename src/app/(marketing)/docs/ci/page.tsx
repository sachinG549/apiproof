import type { Metadata } from "next";
import Link from "next/link";
import { CodeBlock } from "@/components/code-block";
import { getConfig } from "@/lib/config";

export const metadata: Metadata = { title: "CI and GitHub Actions" };

export default function CiDocPage() {
  const site = getConfig().siteUrl;
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">CI and GitHub Actions</h1>
      <p>
        The APIProof CLI is a single dependency-free file that runs on Node 18 or later. It uploads your spec, runs the project's suite, waits for the result, writes a job summary, and sets the exit code.
      </p>

      <h2>Setup</h2>
      <ol>
        <li>Create a token under <Link href="/settings/tokens">Settings → CI tokens</Link>. Save it as the repository secret <code>APIPROOF_TOKEN</code>.</li>
        <li>Copy the project id from the project page. Save it as the repository variable <code>APIPROOF_PROJECT</code>.</li>
        <li>Add the workflow below.</li>
      </ol>
      <CodeBlock
        title=".github/workflows/apiproof.yml"
        code={`name: Agent regression tests
on:
  pull_request:
    paths: ["openapi.yaml"]
  push:
    branches: [main]

jobs:
  apiproof:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Run APIProof
        env:
          APIPROOF_TOKEN: \${{ secrets.APIPROOF_TOKEN }}
          APIPROOF_PROJECT: \${{ vars.APIPROOF_PROJECT }}
        run: |
          curl -fsSL ${site}/cli/apiproof.mjs -o apiproof.mjs
          node apiproof.mjs run --spec openapi.yaml --fail-on-regression`}
      />
      <p>
        Runs on <code>main</code> are labelled <code>main · &lt;sha&gt;</code>. On a pull request, the CLI compares with the latest run on the PR's target branch (<code>GITHUB_BASE_REF</code>), so two open pull requests are never compared with each other. With <code>--fail-on-regression</code>, the job fails when any task that passed in that baseline fails now, even if the overall pass rate is still above the threshold.
      </p>

      <h2>Commands</h2>
      <CodeBlock
        title="shell"
        code={`node apiproof.mjs run [--spec file] [--project id] [--label text]
                     [--threshold 0-100] [--fail-on-regression]
                     [--timeout minutes] [--json]
node apiproof.mjs status <run-id> [--threshold n] [--fail-on-regression]
node apiproof.mjs projects`}
      />
      <ul>
        <li><code>--spec</code>: the document to test. Without it, the project's saved spec or spec URL is used.</li>
        <li><code>--label</code>: shown in reports and history. In GitHub Actions it defaults to the PR number, branch and short SHA.</li>
        <li><code>--threshold</code>: overrides the project's pass-rate threshold for this run.</li>
        <li><code>--baseline</code>: the branch to compare with. It defaults to the pull request's target branch, and otherwise to the previous completed run of the project.</li>
        <li><code>--json</code>: prints the full result, including a <code>gate</code> object with the pass/fail reasons.</li>
      </ul>
      <p>Exit codes: <code>0</code> passed, <code>1</code> failed the gate, <code>2</code> usage, authentication or network error.</p>

      <h2>The published action</h2>
      <p>
        The repository also contains <code>action.yml</code>, a composite action that wraps the same CLI. Once it's referenced from your fork or a tagged release, you can use it in place of the <code>curl</code> step:
      </p>
      <CodeBlock
        title="workflow step"
        code={`- uses: <owner>/apiproof@<tag>
  with:
    url: ${site}
    token: \${{ secrets.APIPROOF_TOKEN }}
    project: \${{ vars.APIPROOF_PROJECT }}
    spec: openapi.yaml`}
      />

      <h2>Other CI systems</h2>
      <p>
        Any runner with Node and network access works. Set <code>APIPROOF_TOKEN</code> and <code>APIPROOF_PROJECT</code> and run the same two commands. GitLab's <code>CI_COMMIT_REF_NAME</code> and <code>CI_COMMIT_SHORT_SHA</code> are used for the default label.
      </p>

      <h2>Timing and quota</h2>
      <p>
        A run scores one task per model at a time. Suites of 5 to 10 tasks usually finish in one to three minutes, depending on the models. Each CI run counts against the monthly quota unless it's served from cache, which happens when the spec, suite and models are identical to an earlier run.
      </p>
    </>
  );
}
