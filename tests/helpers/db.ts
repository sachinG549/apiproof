import { createEmbeddedDb, type DbHandle } from "@/lib/db/client";
import { createStore, type Store } from "@/lib/db/store";
import { createUser } from "@/lib/auth/accounts";

export type TestContext = { handle: DbHandle; store: Store; userId: string; workspaceId: string };

/** A fresh in-memory Postgres with migrations applied and one signed-up user. */
export async function testContext(email = "owner@example.com"): Promise<TestContext> {
  const handle = await createEmbeddedDb();
  const store = createStore(handle);
  const { user, workspace } = await createUser(handle, { email, name: "Test Owner", password: "correct horse battery" });
  return { handle, store, userId: user.id, workspaceId: workspace.id };
}
