import { NextResponse } from "next/server";
import { UserError } from "@/lib/errors";
import { getSession, type SessionContext } from "@/lib/auth/session";
import { getDb, type DbHandle } from "@/lib/db/client";
import { authenticateApiToken } from "@/lib/workspace";

export async function respond(action: () => Promise<Response> | Response): Promise<Response> {
  try {
    return await action();
  } catch (error) {
    if (error instanceof UserError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "Something went wrong while handling that request." }, { status: 500 });
  }
}

/** Rejects cross-site browser requests to cookie-authenticated endpoints. */
export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  if (!origin) return;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new UserError("Cross-site request blocked.", 403);
  }
  if (!host || originHost !== host) throw new UserError("Cross-site request blocked.", 403);
}

export async function sessionRoute(request: Request, handler: (session: SessionContext, handle: DbHandle) => Promise<Response>): Promise<Response> {
  return respond(async () => {
    assertSameOrigin(request);
    const session = await getSession();
    if (!session) throw new UserError("Sign in to continue.", 401);
    return handler(session, await getDb());
  });
}

export async function tokenRoute(
  request: Request,
  handler: (auth: { workspaceId: string; userId: string | null }, handle: DbHandle) => Promise<Response>,
): Promise<Response> {
  return respond(async () => {
    const handle = await getDb();
    const auth = await authenticateApiToken(handle, request.headers.get("authorization"));
    return handler(auth, handle);
  });
}

export async function readJson<T>(request: Request): Promise<T> {
  try {
    return (await request.json()) as T;
  } catch {
    throw new UserError("Send a JSON body.");
  }
}
