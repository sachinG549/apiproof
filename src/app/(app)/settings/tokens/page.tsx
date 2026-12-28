import type { Metadata } from "next";
import Link from "next/link";
import { TokenForm } from "@/components/app/token-form";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { appContext } from "@/lib/app-context";
import { timeAgo } from "@/lib/format";
import { listApiTokens } from "@/lib/workspace";
import { createToken, revokeToken } from "../actions";

export const metadata: Metadata = { title: "CI tokens" };
export const dynamic = "force-dynamic";

export default async function TokensPage() {
  const { handle, workspace } = await appContext("/settings/tokens");
  const tokens = await listApiTokens(handle, workspace.id);
  return (
    <>
      <Card>
        <CardHeader
          title="CI tokens"
          description={<>Tokens can start runs and read results for every project in this workspace. Use one per pipeline so you can revoke it on its own. <Link href="/docs/ci" className="text-brand-ink hover:underline">CI guide</Link></>}
        />
        <CardBody>
          <TokenForm action={createToken} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Active tokens" />
        {tokens.length ? (
          <ul className="divide-y divide-line">
            {tokens.map((token) => (
              <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-sm font-medium">{token.name}</p>
                  <p className="text-[12px] text-faint">
                    <span className="font-mono">{token.prefix}…</span> · created {timeAgo(token.createdAt)} · {token.lastUsedAt ? `last used ${timeAgo(token.lastUsedAt)}` : "never used"}
                  </p>
                </div>
                <form action={revokeToken}>
                  <input type="hidden" name="id" value={token.id} />
                  <Button type="submit" variant="danger" size="sm">Revoke</Button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <CardBody>
            <p className="text-sm text-muted">No tokens yet.</p>
          </CardBody>
        )}
      </Card>
    </>
  );
}
