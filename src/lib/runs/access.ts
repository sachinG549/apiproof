import { and, desc, eq, like, lt, or } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { mapRun, type RunRecord } from "@/lib/db/store";
import { newSecret } from "@/lib/auth/crypto";

export async function runInWorkspace({ db }: DbHandle, runId: string, workspaceId: string): Promise<RunRecord | null> {
  const rows = await db
    .select()
    .from(schema.runs)
    .where(and(eq(schema.runs.id, runId), eq(schema.runs.workspaceId, workspaceId)))
    .limit(1);
  return rows[0] ? mapRun(rows[0]) : null;
}

export async function runByShareToken({ db }: DbHandle, token: string): Promise<RunRecord | null> {
  if (!token || token.length < 20) return null;
  const rows = await db.select().from(schema.runs).where(eq(schema.runs.shareToken, token)).limit(1);
  return rows[0] ? mapRun(rows[0]) : null;
}

/**
 * The latest finished run of the same project created before this one: the comparison baseline.
 * With `baselineRef` (a branch such as "main"), only runs labelled with that ref count, so
 * concurrent pull requests are compared with the target branch, not with each other.
 */
export async function previousRun({ db }: DbHandle, run: RunRecord, baselineRef?: string | null): Promise<RunRecord | null> {
  if (!run.projectId) return null;
  const ref = baselineRef?.trim();
  const escaped = ref?.replace(/[\\%_]/g, (char) => `\\${char}`);
  const rows = await db
    .select()
    .from(schema.runs)
    .where(
      and(
        eq(schema.runs.projectId, run.projectId),
        eq(schema.runs.status, "complete"),
        lt(schema.runs.createdAt, new Date(run.createdAt)),
        ref ? or(eq(schema.runs.label, ref), like(schema.runs.label, `${escaped} · %`)) : undefined,
      ),
    )
    .orderBy(desc(schema.runs.createdAt))
    .limit(1);
  return rows[0] ? mapRun(rows[0]) : null;
}

export async function setSharing({ db }: DbHandle, runId: string, workspaceId: string, enabled: boolean): Promise<string | null> {
  const shareToken = enabled ? newSecret(18).token : null;
  await db
    .update(schema.runs)
    .set({ shareToken })
    .where(and(eq(schema.runs.id, runId), eq(schema.runs.workspaceId, workspaceId)));
  return shareToken;
}
