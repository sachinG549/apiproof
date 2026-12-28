import Link from "next/link";
import { Logo } from "@/components/logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen flex-col">
      <div className="grid-bg pointer-events-none absolute inset-0 opacity-50" aria-hidden />
      <header className="relative mx-auto flex h-14 w-full max-w-6xl items-center px-4 sm:px-6">
        <Logo />
      </header>
      <main className="relative flex flex-1 items-start justify-center px-4 pb-16 pt-8 sm:pt-16">
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
      <footer className="relative pb-6 text-center text-[13px] text-faint">
        <Link href="/privacy" className="hover:text-fg">Privacy</Link>
        <span className="mx-2">·</span>
        <Link href="/terms" className="hover:text-fg">Terms</Link>
      </footer>
    </div>
  );
}
