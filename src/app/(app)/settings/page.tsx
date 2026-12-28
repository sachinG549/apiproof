import type { Metadata } from "next";
import { ActionForm } from "@/components/app/action-form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { requireSession } from "@/lib/auth/session";
import { changePassword, deleteAccount, signOutOthers, updateProfile } from "./actions";

export const metadata: Metadata = { title: "Account settings" };
export const dynamic = "force-dynamic";

export default async function AccountSettingsPage() {
  const { user } = await requireSession("/settings");
  return (
    <>
      <Card>
        <CardHeader title="Profile" />
        <CardBody>
          <ActionForm action={updateProfile} submitLabel="Save profile" pendingLabel="Saving…">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name" htmlFor="name">
                <Input id="name" name="name" defaultValue={user.name} required maxLength={80} />
              </Field>
              <Field label="Email" htmlFor="email" hint={user.githubId ? "Signed in with GitHub too." : "Contact support to change your email."}>
                <Input id="email" value={user.email} disabled readOnly />
              </Field>
            </div>
          </ActionForm>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title={user.passwordHash ? "Change password" : "Set a password"} description={user.passwordHash ? "Changing it signs you out of every other device." : "Add a password so you can also sign in with your email."} />
        <CardBody>
          <ActionForm action={changePassword} submitLabel={user.passwordHash ? "Update password" : "Set password"} pendingLabel="Saving…" resetOnSuccess>
            {user.passwordHash ? (
              <Field label="Current password" htmlFor="current">
                <Input id="current" name="current" type="password" autoComplete="current-password" required className="sm:max-w-sm" />
              </Field>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" htmlFor="password" hint="At least 10 characters.">
                <Input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
              </Field>
              <Field label="Confirm new password" htmlFor="confirm">
                <Input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={10} required />
              </Field>
            </div>
          </ActionForm>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Sessions" description="Signed in on a shared or lost device? End every session except this one." />
        <CardBody>
          <ActionForm action={signOutOthers} submitLabel="Sign out other devices" variant="secondary">
            <span className="sr-only">Sign out of every other session</span>
          </ActionForm>
        </CardBody>
      </Card>

      <Card className="border-fail/30">
        <CardHeader title="Delete account" description="Deletes your account and any workspace where you're the only member, including its projects, runs, keys and tokens. This can't be undone." />
        <CardBody>
          <ActionForm action={deleteAccount} submitLabel="Delete my account" variant="danger" pendingLabel="Deleting…">
            <Field label={<>Type <span className="font-mono">{user.email}</span> to confirm</>} htmlFor="confirm-email">
              <Input id="confirm-email" name="confirm" autoComplete="off" required className="sm:max-w-sm" />
            </Field>
          </ActionForm>
        </CardBody>
      </Card>
    </>
  );
}
