import { NextResponse } from "next/server";
import { readJson, sessionRoute } from "@/lib/http";
import { resolveProviders } from "@/lib/agent/providers";
import { parseSpec } from "@/lib/spec/parse";
import { suggestTasks } from "@/lib/tasks/suggest";
import { UserError } from "@/lib/errors";
import { loadWorkspaceKeys } from "@/lib/workspace";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  return sessionRoute(request, async (session, handle) => {
    const body = await readJson<{ specText?: string }>(request);
    if (!body.specText?.trim()) throw new UserError("Add a spec before asking for task suggestions.");
    const spec = parseSpec(body.specText);
    const providers = resolveProviders({ workspaceKeys: await loadWorkspaceKeys(handle, session.membership.workspace.id) });
    const provider = providers.find((item) => item.kind !== "stub");
    return NextResponse.json(await suggestTasks(spec, provider));
  });
}
