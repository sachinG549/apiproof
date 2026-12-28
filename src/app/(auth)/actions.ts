"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { createStore } from "@/lib/db/store";
import { getConfig } from "@/lib/config";
import {
  authenticate,
  consumeAuthToken,
  createAuthToken,
  createUser,
  deleteOtherSessions,
  findUserByEmail,
  setPassword,
  validateEmail,
} from "@/lib/auth/accounts";
import { endSession, safeNext, startSession } from "@/lib/auth/session";
import { sendEmail } from "@/lib/email";
import { UserError } from "@/lib/errors";
import { field, formAction, type FormState } from "@/lib/forms";
import { clientIpFromHeaders, dayKey, hashIp } from "@/lib/util";

async function throttle(kind: string, limit: number): Promise<void> {
  const ip = clientIpFromHeaders(await headers());
  const count = await createStore(await getDb()).bumpRate(`${kind}:${hashIp(ip, getConfig().appSecret || "apiproof")}`, dayKey());
  if (count > limit) throw new UserError("Too many attempts from this network today. Try again tomorrow or contact support.", 429);
}

export async function signUp(_previous: FormState, form: FormData): Promise<FormState> {
  const result = await formAction(form, async () => {
    if (form.get("terms") !== "on") throw new UserError("Accept the terms to create an account.");
    await throttle("signup", 20);
    const { user } = await createUser(await getDb(), {
      name: field(form, "name", 80),
      email: field(form, "email", 254),
      password: String(form.get("password") || ""),
    });
    await startSession(user.id);
  });
  if (result.ok) redirect("/projects/new?welcome=1");
  return result;
}

export async function signIn(_previous: FormState, form: FormData): Promise<FormState> {
  const result = await formAction(form, async () => {
    await throttle("login", 60);
    const user = await authenticate(await getDb(), field(form, "email", 254), String(form.get("password") || ""));
    await startSession(user.id);
  });
  if (result.ok) redirect(safeNext(field(form, "next")));
  return result;
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/login");
}

export async function requestPasswordReset(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    await throttle("reset", 10);
    const email = validateEmail(field(form, "email", 254));
    const handle = await getDb();
    const user = await findUserByEmail(handle, email);
    const generic = "If an account uses that address, a reset link is on its way. It expires in one hour.";
    if (!user) return { ok: true, message: generic };
    const token = await createAuthToken(handle, user.id, "reset", 60 * 60 * 1000);
    const link = `${getConfig().siteUrl}/reset-password?token=${encodeURIComponent(token)}`;
    const sent = await sendEmail({
      to: user.email,
      subject: "Reset your APIProof password",
      text: `Someone asked to reset the password for ${user.email}.\n\nReset it here (the link works once and expires in one hour):\n${link}\n\nIf this wasn't you, you can ignore this email.`,
      link,
    });
    return { ok: true, message: generic, data: sent.previewUrl ? { previewUrl: sent.previewUrl } : undefined };
  });
}

export async function resetPassword(_previous: FormState, form: FormData): Promise<FormState> {
  const result = await formAction(form, async () => {
    const password = String(form.get("password") || "");
    if (password !== String(form.get("confirm") || "")) throw new UserError("The two passwords don't match.");
    const handle = await getDb();
    const userId = await consumeAuthToken(handle, field(form, "token", 200), "reset");
    await setPassword(handle, userId, password);
    await deleteOtherSessions(handle, userId);
    await startSession(userId);
  });
  if (result.ok) redirect("/dashboard");
  return result;
}
