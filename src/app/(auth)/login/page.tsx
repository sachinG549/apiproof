import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, Divider, GitHubButton } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { githubOAuthEnabled } from "@/lib/config";
import { getSession, safeNext } from "@/lib/auth/session";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in" };

const errors: Record<string, string> = {
  github: "GitHub sign-in didn't complete. Try again, or use your email and password.",
  github_email: "Your GitHub account has no verified email address we can use.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  if (await getSession().catch(() => null)) redirect(safeNext(next));
  return (
    <AuthCard
      title="Sign in to APIProof"
      footer={
        <>
          New here? <Link href="/signup" className="font-medium text-brand-ink hover:underline">Create an account</Link>
        </>
      }
    >
      {error && errors[error] ? <Alert tone="error" className="mb-4">{errors[error]}</Alert> : null}
      {githubOAuthEnabled() ? (
        <>
          <GitHubButton next={next} />
          <Divider />
        </>
      ) : null}
      <LoginForm next={next} />
    </AuthCard>
  );
}
