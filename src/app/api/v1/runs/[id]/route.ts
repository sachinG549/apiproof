import { NextResponse } from "next/server";
import { tokenRoute } from "@/lib/http";
import { UserError } from "@/lib/errors";
import { createStore } from "@/lib/db/store";
import { runInWorkspace } from "@/lib/runs/access";
import { runForApi } from "@/lib/runs/api-view";
import { advanceRun, toReport } from "@/lib/runs/service";
import { getProject } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Returns run status. While a run is pending, each request also scores the next task per model,
 * so a client that polls this endpoint drives the run to completion.
 * `?baseline=<ref>` compares only with earlier runs labelled with that branch (for example "main").
 */
export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  return tokenRoute(request, async ({ workspaceId }, handle) => {
    const { id } = await context.params;
    const store = createStore(handle);
    let run = await runInWorkspace(handle, id, workspaceId);
    if (!run) throw new UserError("No run with that id in this token's workspace.", 404);
    const report = run.status === "complete" || run.status === "error" ? toReport(run, await store.listResults(id)) : await advanceRun(id, store);
    run = (await store.getRun(id)) || run;
    const project = run.projectId ? await getProject(handle, workspaceId, run.projectId) : null;
    const baselineRef = new URL(request.url).searchParams.get("baseline");
    return NextResponse.json(await runForApi(handle, run, report, project?.threshold ?? null, baselineRef));
  });
}
