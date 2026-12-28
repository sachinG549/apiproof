import Link from "next/link";
import { Logo } from "@/components/logo";

const columns = [
  { title: "Product", links: [["/#how-it-works", "How it works"], ["/pricing", "Pricing"], ["/signup", "Create an account"]] },
  { title: "Developers", links: [["/docs", "Quickstart"], ["/docs/ci", "CI and GitHub Actions"], ["/docs/api", "REST API"], ["/docs/failure-modes", "Failure modes"]] },
  { title: "Company", links: [["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"]] },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-3 text-sm leading-6 text-muted">Regression tests for how AI agents use your API.</p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <p className="text-[13px] font-medium">{column.title}</p>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              {column.links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="hover:text-fg">{label}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-5 text-[13px] text-faint sm:px-6">© {new Date().getFullYear()} APIProof. MIT-licensed engine.</p>
      </div>
    </footer>
  );
}
