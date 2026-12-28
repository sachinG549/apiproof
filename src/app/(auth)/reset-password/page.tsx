import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth-card";
import { Alert } from "@/components/ui/alert";
import { ResetForm } from "../forms";

export const metadata: Metadata = { title: "Set a new password" };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthCard title="Set a new password" footer={<Link href="/login" className="font-medium text-brand-ink hover:underline">Back to sign in</Link>}>
      {token ? (
        <ResetForm token={token} />
      ) : (
        <Alert tone="error" title="This link is incomplete">
          Open the link from your email again, or <Link href="/forgot-password">request a new one</Link>.
        </Alert>
      )}
    </AuthCard>
  );
}
