import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { readJson, sessionRoute } from "@/lib/http";
import { UserError } from "@/lib/errors";
import { runInWorkspace, setSharing } from "@/lib/runs/access";

export const dynamic = "force-dynamic";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  return sessionRoute(request, async (session, handle) => {
    const { id } = await context.params;
    const workspaceId = session.membership.workspace.id;
    if (!(await runInWorkspace(handle, id, workspaceId))) throw new UserError("That run does not exist.", 404);
    const { enabled } = await readJson<{ enabled?: boolean }>(request);
    const token = await setSharing(handle, id, workspaceId, Boolean(enabled));
    return NextResponse.json({ url: token ? `${getConfig().siteUrl}/share/${token}` : null });
  });
}
