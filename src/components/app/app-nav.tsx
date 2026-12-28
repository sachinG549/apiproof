"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/dashboard", label: "Projects", match: ["/dashboard", "/projects"] },
  { href: "/settings/tokens", label: "CI tokens", match: ["/settings/tokens"] },
  { href: "/settings", label: "Settings", match: ["/settings"], exclude: ["/settings/tokens"] },
  { href: "/docs", label: "Docs", match: ["/docs"] },
];

export function AppNav({ admin }: { admin: boolean }) {
  const pathname = usePathname();
  const list = admin ? [...items, { href: "/admin", label: "Admin", match: ["/admin"] }] : items;
  return (
    <nav className="-mb-px flex gap-5 overflow-x-auto text-sm">
      {list.map((item) => {
        const active = item.match.some((prefix) => pathname.startsWith(prefix)) && !("exclude" in item && item.exclude?.some((prefix) => pathname.startsWith(prefix)));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn("whitespace-nowrap border-b-2 pb-2.5 pt-1 transition-colors", active ? "border-fg font-medium text-fg" : "border-transparent text-muted hover:text-fg")}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
