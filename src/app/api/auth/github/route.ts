import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getConfig, githubOAuthEnabled } from "@/lib/config";
import { newSecret } from "@/lib/auth/crypto";
import { safeNext } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = getConfig();
  if (!githubOAuthEnabled()) return NextResponse.redirect(new URL("/login", config.siteUrl));
  const next = safeNext(new URL(request.url).searchParams.get("next"));
  const { token: state } = newSecret(16);
  const store = await cookies();
  const options = { httpOnly: true, sameSite: "lax" as const, secure: config.production, path: "/", maxAge: 600 };
  store.set("apiproof_oauth_state", state, options);
  store.set("apiproof_oauth_next", next, options);
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", config.githubClientId);
  url.searchParams.set("redirect_uri", `${config.siteUrl}/api/auth/github/callback`);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);
  url.searchParams.set("allow_signup", "true");
  return NextResponse.redirect(url);
}
