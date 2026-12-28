import { NextResponse } from "next/server";
import { tokenRoute } from "@/lib/http";
import { listProjects } from "@/lib/workspace";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return tokenRoute(request, async ({ workspaceId }, handle) => {
    const projects = await listProjects(handle, workspaceId);
    return NextResponse.json({
      projects: projects.map((project) => ({
        id: project.id,
        name: project.name,
        threshold: project.threshold,
        tasks: project.tasks.length,
        models: project.models,
        specUrl: project.specUrl,
        updatedAt: project.updatedAt.toISOString(),
      })),
    });
  });
}
