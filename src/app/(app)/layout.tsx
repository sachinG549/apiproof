import { AppNav } from "@/components/app/app-nav";
import { UserMenu } from "@/components/app/user-menu";
import { Logo } from "@/components/logo";
import { getConfig } from "@/lib/config";
import { requireSession } from "@/lib/auth/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, membership } = await requireSession();
  const admin = getConfig().adminEmails.includes(user.email);
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex h-14 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Logo href="/dashboard" />
              <span className="text-line-strong" aria-hidden>/</span>
              <span className="truncate text-sm text-muted">{membership.workspace.name}</span>
            </div>
            <UserMenu name={user.name} email={user.email} workspace={membership.workspace.name} />
          </div>
          <AppNav admin={admin} />
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
