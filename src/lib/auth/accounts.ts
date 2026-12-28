import { and, asc, eq, gt, isNull, ne } from "drizzle-orm";
import type { DbHandle } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { hashPassword, hashToken, newSecret, verifyPassword } from "@/lib/auth/crypto";
import { UserError } from "@/lib/errors";
import { newId } from "@/lib/util";

export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const SESSION_REFRESH_MS = 24 * 60 * 60 * 1000;

export type User = typeof schema.users.$inferSelect;
export type Workspace = typeof schema.workspaces.$inferSelect;
export type Membership = { workspace: Workspace; role: string };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateEmail(email: string): string {
  const clean = normalizeEmail(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) || clean.length > 254) throw new UserError("Enter a valid email address.");
  return clean;
}

export function validatePassword(password: string): string {
  if (password.length < 10) throw new UserError("Use at least 10 characters for your password.");
  if (password.length > 200) throw new UserError("Passwords can be at most 200 characters.");
  return password;
}

export async function createUser(
  { db }: DbHandle,
  input: { email: string; name: string; password?: string; githubId?: string; verified?: boolean },
): Promise<{ user: User; workspace: Workspace }> {
  const email = validateEmail(input.email);
  const name = input.name.trim().slice(0, 80) || email.split("@")[0];
  const existing = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email)).limit(1);
  if (existing.length) throw new UserError("An account with that email already exists. Sign in instead.", 409);
  const passwordHash = input.password ? await hashPassword(validatePassword(input.password)) : null;
  const now = new Date();
  const [user] = await db
    .insert(schema.users)
    .values({
      id: newId(),
      email,
      name,
      passwordHash,
      githubId: input.githubId || null,
      emailVerifiedAt: input.verified ? now : null,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const [workspace] = await db
    .insert(schema.workspaces)
    .values({ id: newId(), name: `${name.split(" ")[0]}'s workspace`, plan: "free", createdAt: now })
    .returning();
  await db.insert(schema.workspaceMembers).values({ workspaceId: workspace.id, userId: user.id, role: "owner", createdAt: now });
  return { user, workspace };
}

export async function findUserByEmail({ db }: DbHandle, email: string): Promise<User | null> {
  const rows = await db.select().from(schema.users).where(eq(schema.users.email, normalizeEmail(email))).limit(1);
  return rows[0] || null;
}

export async function findUserById({ db }: DbHandle, id: string): Promise<User | null> {
  const rows = await db.select().from(schema.users).where(eq(schema.users.id, id)).limit(1);
  return rows[0] || null;
}

const DUMMY_HASH = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

export async function authenticate(handle: DbHandle, email: string, password: string): Promise<User> {
  const user = await findUserByEmail(handle, email);
  // Verify against a dummy hash when the user is missing so response time does not reveal which emails exist.
  const ok = await verifyPassword(password, user?.passwordHash || DUMMY_HASH);
  if (!user || !user.passwordHash || !ok) throw new UserError("That email and password don't match an account.", 401);
  return user;
}

export async function createSession({ db }: DbHandle, userId: string, userAgent?: string | null): Promise<{ token: string; expiresAt: Date }> {
  const { token, hash } = newSecret();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await db.insert(schema.sessions).values({
    id: hash,
    userId,
    expiresAt,
    createdAt: new Date(),
    lastSeenAt: new Date(),
    userAgent: userAgent?.slice(0, 300) || null,
  });
  return { token, expiresAt };
}

export async function userForSession({ db }: DbHandle, token: string): Promise<{ user: User; sessionId: string } | null> {
  if (!token) return null;
  const id = hashToken(token);
  const rows = await db
    .select({ user: schema.users, session: schema.sessions })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(and(eq(schema.sessions.id, id), gt(schema.sessions.expiresAt, new Date())))
    .limit(1);
  const row = rows[0];
  if (!row) return null;
  if (Date.now() - row.session.lastSeenAt.getTime() > SESSION_REFRESH_MS) {
    await db
      .update(schema.sessions)
      .set({ lastSeenAt: new Date(), expiresAt: new Date(Date.now() + SESSION_TTL_MS) })
      .where(eq(schema.sessions.id, id));
  }
  return { user: row.user, sessionId: id };
}

export async function deleteSession({ db }: DbHandle, token: string): Promise<void> {
  await db.delete(schema.sessions).where(eq(schema.sessions.id, hashToken(token)));
}

export async function deleteOtherSessions({ db }: DbHandle, userId: string, keepSessionId?: string): Promise<void> {
  await db
    .delete(schema.sessions)
    .where(keepSessionId ? and(eq(schema.sessions.userId, userId), ne(schema.sessions.id, keepSessionId)) : eq(schema.sessions.userId, userId));
}

export type AuthTokenPurpose = "reset" | "verify";

export async function createAuthToken({ db }: DbHandle, userId: string, purpose: AuthTokenPurpose, ttlMs: number): Promise<string> {
  const { token, hash } = newSecret();
  await db.insert(schema.authTokens).values({ id: hash, userId, purpose, expiresAt: new Date(Date.now() + ttlMs), createdAt: new Date() });
  return token;
}

/** Marks the token used and returns its user. A token works once. */
export async function consumeAuthToken({ db }: DbHandle, token: string, purpose: AuthTokenPurpose): Promise<string> {
  const id = hashToken(token);
  const rows = await db
    .update(schema.authTokens)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(schema.authTokens.id, id),
        eq(schema.authTokens.purpose, purpose),
        isNull(schema.authTokens.usedAt),
        gt(schema.authTokens.expiresAt, new Date()),
      ),
    )
    .returning({ userId: schema.authTokens.userId });
  if (!rows[0]) throw new UserError("That link has expired or was already used. Request a new one.", 410);
  return rows[0].userId;
}

export async function setPassword({ db }: DbHandle, userId: string, password: string): Promise<void> {
  const passwordHash = await hashPassword(validatePassword(password));
  await db.update(schema.users).set({ passwordHash, updatedAt: new Date() }).where(eq(schema.users.id, userId));
}

export async function primaryMembership({ db }: DbHandle, userId: string): Promise<Membership | null> {
  const rows = await db
    .select({ workspace: schema.workspaces, role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .innerJoin(schema.workspaces, eq(schema.workspaces.id, schema.workspaceMembers.workspaceId))
    .where(eq(schema.workspaceMembers.userId, userId))
    .orderBy(asc(schema.workspaceMembers.createdAt))
    .limit(1);
  return rows[0] || null;
}

export async function isMember({ db }: DbHandle, userId: string, workspaceId: string): Promise<boolean> {
  const rows = await db
    .select({ role: schema.workspaceMembers.role })
    .from(schema.workspaceMembers)
    .where(and(eq(schema.workspaceMembers.userId, userId), eq(schema.workspaceMembers.workspaceId, workspaceId)))
    .limit(1);
  return rows.length > 0;
}

/** Deletes the user, and any workspace where they were the only member. */
export async function deleteAccount({ db }: DbHandle, userId: string): Promise<void> {
  const memberships = await db
    .select({ workspaceId: schema.workspaceMembers.workspaceId })
    .from(schema.workspaceMembers)
    .where(eq(schema.workspaceMembers.userId, userId));
  for (const { workspaceId } of memberships) {
    const others = await db
      .select({ userId: schema.workspaceMembers.userId })
      .from(schema.workspaceMembers)
      .where(and(eq(schema.workspaceMembers.workspaceId, workspaceId), ne(schema.workspaceMembers.userId, userId)))
      .limit(1);
    if (!others.length) await db.delete(schema.workspaces).where(eq(schema.workspaces.id, workspaceId));
  }
  await db.delete(schema.users).where(eq(schema.users.id, userId));
}
