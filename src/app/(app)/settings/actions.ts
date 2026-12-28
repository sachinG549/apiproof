"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { deleteAccount as removeAccount, deleteOtherSessions, setPassword } from "@/lib/auth/accounts";
import { verifyPassword } from "@/lib/auth/crypto";
import { endSession, requireSession } from "@/lib/auth/session";
import { UserError } from "@/lib/errors";
import { field, formAction, type FormState } from "@/lib/forms";
import { createApiToken, deleteProviderKey, renameWorkspace, revokeApiToken, saveProviderKey } from "@/lib/workspace";

async function workspaceAdmin() {
  const session = await requireSession();
  if (!["owner", "admin"].includes(session.membership.role)) throw new UserError("Only workspace owners and admins can change this.", 403);
  return session;
}

export async function updateProfile(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await requireSession();
    const name = field(form, "name", 80);
    if (!name) throw new UserError("Your name can't be empty.");
    await (await getDb()).db.update(schema.users).set({ name, updatedAt: new Date() }).where(eq(schema.users.id, session.user.id));
    revalidatePath("/", "layout");
    return { ok: true, message: "Profile saved." };
  });
}

export async function changePassword(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await requireSession();
    const current = String(form.get("current") || "");
    const next = String(form.get("password") || "");
    if (session.user.passwordHash && !(await verifyPassword(current, session.user.passwordHash))) throw new UserError("Your current password is incorrect.");
    if (next !== String(form.get("confirm") || "")) throw new UserError("The new passwords don't match.");
    const handle = await getDb();
    await setPassword(handle, session.user.id, next);
    await deleteOtherSessions(handle, session.user.id, session.sessionId);
    return { ok: true, message: "Password updated. Other devices were signed out." };
  });
}

export async function signOutOthers(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await requireSession();
    await deleteOtherSessions(await getDb(), session.user.id, session.sessionId);
    return { ok: true, message: "Signed out of every other device." };
  });
}

export async function deleteAccount(_previous: FormState, form: FormData): Promise<FormState> {
  const result = await formAction(form, async () => {
    const session = await requireSession();
    if (field(form, "confirm", 254).toLowerCase() !== session.user.email) throw new UserError("Type your email address exactly to confirm.");
    await removeAccount(await getDb(), session.user.id);
    await endSession();
  });
  if (result.ok) redirect("/");
  return result;
}

export async function updateWorkspace(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await workspaceAdmin();
    await renameWorkspace(await getDb(), session.membership.workspace.id, field(form, "name", 80));
    revalidatePath("/", "layout");
    return { ok: true, message: "Workspace renamed." };
  });
}

export async function saveKey(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await workspaceAdmin();
    await saveProviderKey(await getDb(), session.membership.workspace.id, field(form, "provider", 40), field(form, "apiKey", 400), field(form, "model", 100));
    revalidatePath("/settings/keys");
    return { ok: true, message: "Key saved. New runs use it right away." };
  });
}

export async function removeKey(form: FormData): Promise<void> {
  const session = await workspaceAdmin();
  await deleteProviderKey(await getDb(), session.membership.workspace.id, field(form, "provider", 40));
  revalidatePath("/settings/keys");
}

export async function createToken(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    const session = await workspaceAdmin();
    const { token } = await createApiToken(await getDb(), session.membership.workspace.id, session.user.id, field(form, "name", 60));
    revalidatePath("/settings/tokens");
    return { ok: true, data: { token } };
  });
}

export async function revokeToken(form: FormData): Promise<void> {
  const session = await workspaceAdmin();
  await revokeApiToken(await getDb(), session.membership.workspace.id, field(form, "id", 40));
  revalidatePath("/settings/tokens");
}
