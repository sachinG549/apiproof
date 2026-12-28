import { desc, gte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { timeAgo } from "@/lib/format";
import { monthStart } from "@/lib/workspace";
import { requireAdmin, setPlan } from "./actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin();
  const { db } = await getDb();
  const since = daysAgo(30);
  const [users] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.users);
  const [runs] = await db
    .select({
      total: sql<number>`count(*)::int`,
      ci: sql<number>`count(*) filter (where ${schema.runs.trigger} = 'ci')::int`,
      specs: sql<number>`count(distinct ${schema.runs.specHash})::int`,
    })
    .from(schema.runs)
    .where(gte(schema.runs.createdAt, since));
  const workspaces = await db
    .select({
      id: schema.workspaces.id,
      name: schema.workspaces.name,
      plan: schema.workspaces.plan,
      createdAt: schema.workspaces.createdAt,
      runs: sql<number>`(select count(*)::int from runs r where r.workspace_id = ${schema.workspaces.id} and r.created_at >= ${monthStart()})`,
      owner: sql<string>`(select u.email from workspace_members m join users u on u.id = m.user_id where m.workspace_id = ${schema.workspaces.id} order by m.created_at limit 1)`,
    })
    .from(schema.workspaces)
    .orderBy(desc(schema.workspaces.createdAt))
    .limit(100);
  const messages = await db.select().from(schema.contactMessages).orderBy(desc(schema.contactMessages.createdAt)).limit(25);

  return (
    <>
      <PageHeader title="Admin" description="Operational view. Visible only to addresses in ADMIN_EMAILS." />
      <div className="grid gap-4 sm:grid-cols-4">
        {[
          ["Users", users?.count ?? 0],
          ["Runs, last 30 days", runs?.total ?? 0],
          ["CI runs, last 30 days", runs?.ci ?? 0],
          ["Distinct specs, last 30 days", runs?.specs ?? 0],
        ].map(([label, value]) => (
          <Card key={String(label)} className="p-4">
            <p className="text-[13px] text-muted">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{Number(value).toLocaleString()}</p>
          </Card>
        ))}
      </div>

      <Card className="mt-6">
        <CardHeader title="Workspaces" description="Newest first. Changing the plan takes effect immediately." />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line bg-subtle text-[12px] text-faint">
              <tr>
                <th className="px-5 py-2 font-medium">Workspace</th>
                <th className="px-3 py-2 font-medium">Owner</th>
                <th className="px-3 py-2 font-medium">Runs this month</th>
                <th className="px-5 py-2 font-medium">Plan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {workspaces.map((workspace) => (
                <tr key={workspace.id}>
                  <td className="px-5 py-2.5">
                    {workspace.name}
                    <p className="text-[12px] text-faint">{timeAgo(workspace.createdAt)}</p>
                  </td>
                  <td className="px-3 py-2.5 text-muted">{workspace.owner}</td>
                  <td className="px-3 py-2.5 tabular-nums">{workspace.runs}</td>
                  <td className="px-5 py-2.5">
                    <form action={setPlan} className="flex items-center gap-2">
                      <input type="hidden" name="workspaceId" value={workspace.id} />
                      <Select name="plan" defaultValue={workspace.plan} className="h-8 w-32">
                        <option value="free">Free</option>
                        <option value="team">Team</option>
                        <option value="enterprise">Enterprise</option>
                      </Select>
                      <Button type="submit" size="sm" variant="secondary">Save</Button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader title="Contact messages" description="Latest 25." />
        {messages.length ? (
          <ul className="divide-y divide-line">
            {messages.map((message) => (
              <li key={message.id} className="px-5 py-3.5">
                <p className="text-sm font-medium">
                  {message.name} <span className="font-normal text-muted">&lt;{message.email}&gt;</span>
                  {message.company ? <span className="font-normal text-faint"> · {message.company}</span> : null}
                </p>
                <p className="text-[12px] uppercase tracking-wide text-faint">
                  {message.topic} · {timeAgo(message.createdAt)}
                </p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-6 text-muted">{message.message}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-5 py-4 text-sm text-muted">No messages yet.</p>
        )}
      </Card>
    </>
  );
}

function daysAgo(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date;
}
