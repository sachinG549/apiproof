"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const items = [
  { href: "/settings", label: "Account" },
  { href: "/settings/workspace", label: "Workspace and plan" },
  { href: "/settings/keys", label: "Model keys" },
  { href: "/settings/tokens", label: "CI tokens" },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn("whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition-colors", pathname === item.href ? "bg-subtle font-medium text-fg" : "text-muted hover:text-fg")}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
