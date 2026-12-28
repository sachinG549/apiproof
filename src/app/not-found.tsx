import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo />
      <p className="mt-10 font-mono text-sm text-faint">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">This page doesn't exist</h1>
      <p className="mt-2 max-w-sm text-sm text-muted">The link may be wrong, or the report may have been made private.</p>
      <div className="mt-6 flex gap-2">
        <ButtonLink href="/" variant="secondary">Home</ButtonLink>
        <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
      </div>
    </div>
  );
}
