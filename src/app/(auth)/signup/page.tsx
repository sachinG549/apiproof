import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthCard, Divider, GitHubButton } from "@/components/auth-card";
import { githubOAuthEnabled } from "@/lib/config";
import { getSession } from "@/lib/auth/session";
import { SignupForm } from "../forms";

export const metadata: Metadata = { title: "Create an account" };

export default async function SignupPage() {
  if (await getSession().catch(() => null)) redirect("/dashboard");
  return (
    <AuthCard
      title="Create your account"
      description="Free plan with 25 runs a month. No card required."
      footer={
        <>
          Already have an account? <Link href="/login" className="font-medium text-brand-ink hover:underline">Sign in</Link>
        </>
      }
    >
      {githubOAuthEnabled() ? (
        <>
          <GitHubButton next="/projects/new?welcome=1" />
          <Divider />
        </>
      ) : null}
      <SignupForm />
    </AuthCard>
  );
}
