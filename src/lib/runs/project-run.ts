import { eq } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { createStore, type RunTrigger } from "@/lib/db/store";
import { UserError } from "@/lib/errors";
import { fetchPublicSpec } from "@/lib/spec/fetch-url";
import { createRun } from "@/lib/runs/service";
import type { Project } from "@/lib/workspace";

/** Starts a run of a project's suite. A spec URL is re-fetched so each run tests the current document. */
export async function runProject(
  handle: DbHandle,
  project: Project,
  input: { trigger: RunTrigger; userId?: string | null; label?: string | null; specText?: string | null; tasks?: string[] | null },
): Promise<{ id: string; cached: boolean }> {
  let specText = input.specText?.trim() ? input.specText : null;
  if (!specText && project.specUrl) {
    specText = await fetchPublicSpec(project.specUrl);
    await handle.db.update(schema.projects).set({ specText, updatedAt: new Date() }).where(eq(schema.projects.id, project.id));
  }
  specText = specText || project.specText;
  if (!specText) throw new UserError("This project has no spec yet. Add one in the project's suite settings.");
  const tasks = input.tasks?.length ? input.tasks : project.tasks;
  if (!tasks.length) throw new UserError("This project has no tasks yet. Add at least one task to its suite.");
  return createRun({
    specText,
    tasks,
    workspaceId: project.workspaceId,
    projectId: project.id,
    userId: input.userId,
    trigger: input.trigger,
    label: input.label,
    models: project.models,
    store: createStore(handle),
  });
}
