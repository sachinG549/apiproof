"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { getConfig } from "@/lib/config";
import { requireSession } from "@/lib/auth/session";

export async function requireAdmin() {
  const session = await requireSession("/admin");
  if (!getConfig().adminEmails.includes(session.user.email)) notFound();
  return session;
}

export async function setPlan(form: FormData): Promise<void> {
  await requireAdmin();
  const workspaceId = String(form.get("workspaceId") || "");
  const plan = String(form.get("plan") || "");
  if (!["free", "team", "enterprise"].includes(plan)) return;
  await (await getDb()).db.update(schema.workspaces).set({ plan }).where(eq(schema.workspaces.id, workspaceId));
  revalidatePath("/admin");
}
