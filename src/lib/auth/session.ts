import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/lib/db/client";
import { getConfig } from "@/lib/config";
import {
  createSession,
  deleteSession,
  primaryMembership,
  userForSession,
  type Membership,
  type User,
} from "@/lib/auth/accounts";

export const SESSION_COOKIE = "apiproof_session";

export type SessionContext = { user: User; sessionId: string; membership: Membership };

export const getSession = cache(async (): Promise<SessionContext | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const handle = await getDb();
  const found = await userForSession(handle, token);
  if (!found) return null;
  const membership = await primaryMembership(handle, found.user.id);
  if (!membership) return null;
  return { user: found.user, sessionId: found.sessionId, membership };
});

export async function requireSession(next?: string): Promise<SessionContext> {
  const session = await getSession();
  if (!session) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return session;
}

export async function startSession(userId: string): Promise<void> {
  const handle = await getDb();
  const userAgent = (await headers()).get("user-agent");
  const { token, expiresAt } = await createSession(handle, userId, userAgent);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: getConfig().production,
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await deleteSession(await getDb(), token);
  store.delete(SESSION_COOKIE);
}

/** Only same-site paths are allowed as a post-login destination. */
export function safeNext(value: unknown, fallback = "/dashboard"): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
