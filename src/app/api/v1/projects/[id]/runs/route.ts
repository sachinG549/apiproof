import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { readJson, tokenRoute } from "@/lib/http";
import { UserError } from "@/lib/errors";
import { runProject } from "@/lib/runs/project-run";
import { getProject } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/**
 * Starts a run. Body (all optional): { spec: string, label: string, tasks: string[] }.
 * Without `spec`, the project's saved spec (or spec URL) is used.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return tokenRoute(request, async ({ workspaceId, userId }, handle) => {
    const { id } = await context.params;
    const project = await getProject(handle, workspaceId, id);
    if (!project) throw new UserError("No project with that id in this token's workspace.", 404);
    const body = request.headers.get("content-length") === "0" ? {} : await readJson<{ spec?: unknown; label?: unknown; tasks?: unknown }>(request);
    if (body.spec !== undefined && typeof body.spec !== "string") throw new UserError("`spec` must be the spec document as a string (JSON or YAML).");
    if (body.tasks !== undefined && !Array.isArray(body.tasks)) throw new UserError("`tasks` must be an array of strings.");
    const created = await runProject(handle, project, {
      trigger: "ci",
      userId,
      label: typeof body.label === "string" ? body.label : null,
      specText: typeof body.spec === "string" ? body.spec : null,
      tasks: Array.isArray(body.tasks) ? body.tasks.map(String) : null,
    });
    const siteUrl = getConfig().siteUrl;
    return NextResponse.json(
      { id: created.id, cached: created.cached, url: `${siteUrl}/projects/${project.id}/runs/${created.id}`, statusUrl: `${siteUrl}/api/v1/runs/${created.id}` },
      { status: created.cached ? 200 : 201 },
    );
  });
}
