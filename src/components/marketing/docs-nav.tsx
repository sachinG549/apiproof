"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export const DOC_PAGES = [
  { href: "/docs", label: "Quickstart" },
  { href: "/docs/tasks", label: "Writing tasks and grading" },
  { href: "/docs/ci", label: "CI and GitHub Actions" },
  { href: "/docs/api", label: "REST API" },
  { href: "/docs/failure-modes", label: "Failure modes and checks" },
];

export function DocsNav() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Documentation">
      {DOC_PAGES.map((page) => (
        <Link
          key={page.href}
          href={page.href}
          className={cn("whitespace-nowrap rounded-lg px-3 py-1.5 text-sm transition-colors", pathname === page.href ? "bg-subtle font-medium text-fg" : "text-muted hover:text-fg")}
        >
          {page.label}
        </Link>
      ))}
    </nav>
  );
}
