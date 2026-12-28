import { NextResponse } from "next/server";
import { readJson, sessionRoute } from "@/lib/http";
import { deleteProject, updateProject, type ProjectInput } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return sessionRoute(request, async (session, handle) => {
    const { id } = await context.params;
    const body = await readJson<Partial<ProjectInput>>(request);
    const { workspace } = session.membership;
    const project = await updateProject(handle, workspace.id, id, body, workspace.plan);
    return NextResponse.json({ id: project.id });
  });
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  return sessionRoute(request, async (session, handle) => {
    const { id } = await context.params;
    await deleteProject(handle, session.membership.workspace.id, id);
    return NextResponse.json({ ok: true });
  });
}
