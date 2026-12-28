import { LifeBuoy, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { signOut } from "@/app/(auth)/actions";

export function UserMenu({ name, email, workspace }: { name: string; email: string; workspace: string }) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <details className="group relative">
      <summary className="flex size-8 items-center justify-center rounded-full bg-brand-soft text-[12px] font-semibold text-brand-ink ring-offset-2 transition hover:ring-2 hover:ring-line-strong" aria-label="Account menu">
        {initials || "?"}
      </summary>
      <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-raised shadow-pop">
        <div className="border-b border-line px-4 py-3">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="truncate text-[13px] text-muted">{email}</p>
          <p className="mt-1 truncate text-[12px] text-faint">{workspace}</p>
        </div>
        <div className="p-1 text-sm">
          <Link href="/settings" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted hover:bg-subtle hover:text-fg">
            <Settings className="size-4" aria-hidden /> Settings
          </Link>
          <Link href="/contact?topic=support" className="flex items-center gap-2 rounded-lg px-3 py-2 text-muted hover:bg-subtle hover:text-fg">
            <LifeBuoy className="size-4" aria-hidden /> Contact support
          </Link>
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-muted hover:bg-subtle hover:text-fg">
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </div>
    </details>
  );
}
