import { NextResponse } from "next/server";
import { sessionRoute } from "@/lib/http";
import { UserError } from "@/lib/errors";
import { createStore } from "@/lib/db/store";
import { runInWorkspace } from "@/lib/runs/access";
import { advanceRun } from "@/lib/runs/service";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return sessionRoute(request, async (session, handle) => {
    const { id } = await context.params;
    const run = await runInWorkspace(handle, id, session.membership.workspace.id);
    if (!run) throw new UserError("That run does not exist.", 404);
    return NextResponse.json(await advanceRun(run.id, createStore(handle)));
  });
}
