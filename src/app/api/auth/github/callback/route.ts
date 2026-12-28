import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getConfig } from "@/lib/config";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { createUser, findUserByEmail } from "@/lib/auth/accounts";
import { safeNext, startSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type GitHubUser = { id: number; login: string; name: string | null };
type GitHubEmail = { email: string; primary: boolean; verified: boolean };

export async function GET(request: Request) {
  const config = getConfig();
  const fail = (code = "github") => NextResponse.redirect(new URL(`/login?error=${code}`, config.siteUrl));
  const params = new URL(request.url).searchParams;
  const store = await cookies();
  const expected = store.get("apiproof_oauth_state")?.value || "";
  const next = safeNext(store.get("apiproof_oauth_next")?.value);
  store.delete("apiproof_oauth_state");
  store.delete("apiproof_oauth_next");
  const state = params.get("state") || "";
  const code = params.get("code");
  if (!code || !expected || state.length !== expected.length || !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) return fail();

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ client_id: config.githubClientId, client_secret: config.githubClientSecret, code, redirect_uri: `${config.siteUrl}/api/auth/github/callback` }),
      signal: AbortSignal.timeout(10_000),
    });
    const { access_token: accessToken } = (await tokenResponse.json()) as { access_token?: string };
    if (!accessToken) return fail();
    const auth = { authorization: `Bearer ${accessToken}`, accept: "application/vnd.github+json", "user-agent": "APIProof" };
    const [profileResponse, emailsResponse] = await Promise.all([
      fetch("https://api.github.com/user", { headers: auth, signal: AbortSignal.timeout(10_000) }),
      fetch("https://api.github.com/user/emails", { headers: auth, signal: AbortSignal.timeout(10_000) }),
    ]);
    if (!profileResponse.ok || !emailsResponse.ok) return fail();
    const profile = (await profileResponse.json()) as GitHubUser;
    const emails = (await emailsResponse.json()) as GitHubEmail[];
    const email = emails.find((item) => item.primary && item.verified)?.email || emails.find((item) => item.verified)?.email;
    if (!email) return fail("github_email");

    const handle = await getDb();
    const githubId = String(profile.id);
    const [linked] = await handle.db.select().from(schema.users).where(eq(schema.users.githubId, githubId)).limit(1);
    let userId = linked?.id;
    let isNew = false;
    if (!userId) {
      const existing = await findUserByEmail(handle, email);
      if (existing) {
        await handle.db.update(schema.users).set({ githubId, emailVerifiedAt: existing.emailVerifiedAt || new Date() }).where(eq(schema.users.id, existing.id));
        userId = existing.id;
      } else {
        const created = await createUser(handle, { email, name: profile.name || profile.login, githubId, verified: true });
        userId = created.user.id;
        isNew = true;
      }
    }
    await startSession(userId);
    return NextResponse.redirect(new URL(isNew ? "/projects/new?welcome=1" : next, config.siteUrl));
  } catch (error) {
    console.error("GitHub sign-in failed", error);
    return fail();
  }
}
