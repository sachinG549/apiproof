import { KeyRound } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/app/action-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/field";
import { providerCatalog } from "@/lib/agent/providers";
import { appContext } from "@/lib/app-context";
import { getConfig } from "@/lib/config";
import { timeAgo } from "@/lib/format";
import { listProviderKeys } from "@/lib/workspace";
import { removeKey, saveKey } from "../actions";

export const metadata: Metadata = { title: "Model keys" };
export const dynamic = "force-dynamic";

export default async function ModelKeysPage() {
  const { handle, workspace } = await appContext("/settings/keys");
  const keys = await listProviderKeys(handle, workspace.id);
  const catalog = providerCatalog();
  const secretMissing = !getConfig().appSecret;
  return (
    <>
      <Card>
        <CardHeader title="Model keys" description="Runs use your workspace key when one is set, and the shared platform key otherwise. Keys are encrypted with AES-256-GCM. Only the last four characters are ever shown." />
        <ul className="divide-y divide-line">
          {catalog.map((entry) => {
            const own = keys.find((key) => key.provider === entry.kind);
            const platform = Boolean(process.env[entry.envKey]);
            return (
              <li key={entry.kind} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-subtle text-muted">
                    <KeyRound className="size-4" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{entry.name}</p>
                    <p className="font-mono text-[12px] text-faint">{own?.model || entry.defaultModel}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {own ? (
                    <>
                      <span className="text-[12px] text-muted">
                        Workspace key <span className="font-mono">…{own.last4}</span> · {timeAgo(own.updatedAt)}
                      </span>
                      <form action={removeKey}>
                        <input type="hidden" name="provider" value={entry.kind} />
                        <Button type="submit" variant="ghost" size="sm">Remove</Button>
                      </form>
                    </>
                  ) : platform ? (
                    <Badge tone="pass">Shared key</Badge>
                  ) : (
                    <Badge>Not configured</Badge>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card>
        <CardHeader title="Add or replace a key" description="A new key for a provider replaces the old one. Set a model id to test a specific model, for example claude-sonnet-5-5 or gpt-5-mini." />
        <CardBody>
          {secretMissing ? (
            <Alert tone="error">APP_SECRET isn't set on this server, so keys can't be encrypted. Set it in the environment and redeploy.</Alert>
          ) : (
            <ActionForm action={saveKey} submitLabel="Save key" pendingLabel="Saving…" resetOnSuccess>
              <div className="grid gap-4 sm:grid-cols-[180px_minmax(0,1fr)]">
                <Field label="Provider" htmlFor="provider">
                  <Select id="provider" name="provider" defaultValue="anthropic">
                    {catalog.map((entry) => (
                      <option key={entry.kind} value={entry.kind}>{entry.name}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="API key" htmlFor="apiKey">
                  <Input id="apiKey" name="apiKey" type="password" autoComplete="off" spellCheck={false} required placeholder="sk-ant-… / sk-… / AIza… / gsk_…" className="font-mono" />
                </Field>
              </div>
              <Field label="Model id" htmlFor="model" hint="Optional. Leave blank for the provider default shown above.">
                <Input id="model" name="model" spellCheck={false} placeholder="claude-opus-5-5" className="font-mono sm:max-w-sm" />
              </Field>
            </ActionForm>
          )}
        </CardBody>
      </Card>
    </>
  );
}
