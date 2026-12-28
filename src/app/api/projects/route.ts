import { NextResponse } from "next/server";
import { readJson, sessionRoute } from "@/lib/http";
import { createProject, type ProjectInput } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return sessionRoute(request, async (session, handle) => {
    const body = await readJson<ProjectInput>(request);
    const { workspace } = session.membership;
    const project = await createProject(handle, workspace.id, session.user.id, body, workspace.plan);
    return NextResponse.json({ id: project.id }, { status: 201 });
  });
}
