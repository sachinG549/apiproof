import { NextResponse } from "next/server";
import { sessionRoute } from "@/lib/http";
import { UserError } from "@/lib/errors";
import { runProject } from "@/lib/runs/project-run";
import { getProject } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return sessionRoute(request, async (session, handle) => {
    const { id } = await context.params;
    const project = await getProject(handle, session.membership.workspace.id, id);
    if (!project) throw new UserError("That project does not exist.", 404);
    const created = await runProject(handle, project, { trigger: "web", userId: session.user.id });
    return NextResponse.json(created, { status: created.cached ? 200 : 201 });
  });
}
