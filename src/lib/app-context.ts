import { getDb } from "@/lib/db/client";
import { planFor } from "@/lib/config";
import { providerCatalog, resolveProviders } from "@/lib/agent/providers";
import { requireSession } from "@/lib/auth/session";
import { loadWorkspaceKeys, runsThisMonth } from "@/lib/workspace";

/** Everything an app page usually needs: the session, the DB, plan limits, usage and available models. */
export async function appContext(next?: string) {
  const session = await requireSession(next);
  const handle = await getDb();
  const workspace = session.membership.workspace;
  const [used, keys] = await Promise.all([runsThisMonth(handle, workspace.id), loadWorkspaceKeys(handle, workspace.id)]);
  const providers = resolveProviders({ workspaceKeys: keys });
  return { session, handle, workspace, plan: planFor(workspace.plan), used, providers };
}

export function editorModels(providers: { id: string; model: string; kind: string; label: string }[]) {
  const models: { kind: string; name: string; model: string | null; available: boolean }[] = providerCatalog().map((entry) => {
    const provider = providers.find((item) => item.id === entry.kind);
    return { kind: entry.kind, name: entry.name, model: provider?.model || null, available: Boolean(provider) };
  });
  const stub = providers.find((provider) => provider.kind === "stub");
  if (stub) models.push({ kind: stub.id, name: stub.label, model: "development only", available: true });
  return models;
}
