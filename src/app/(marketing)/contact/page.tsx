import { Building2, LifeBuoy, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { getSession } from "@/lib/auth/session";
import { ContactForm } from "./contact-form";

export const metadata: Metadata = { title: "Contact", description: "Talk to the APIProof team about plans, self-hosting, or support." };

const reasons = [
  { icon: Building2, title: "Team and Enterprise", body: "Higher run volume, invoice billing, self-hosted deployments and security reviews." },
  { icon: LifeBuoy, title: "Support", body: "A run that looks wrong, a spec that won't parse, or a CI question. Include the report link if you have one." },
  { icon: ShieldCheck, title: "Security", body: "Report a vulnerability or request our data handling details. Choose the Security topic." },
];

export default async function ContactPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  const session = await getSession().catch(() => null);
  return (
    <div className="mx-auto grid max-w-6xl gap-12 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="text-4xl font-semibold tracking-tight">Talk to us</h1>
        <p className="mt-3 text-lg leading-8 text-muted">A person reads every message. Expect a reply within one business day.</p>
        <ul className="mt-10 space-y-6">
          {reasons.map((reason) => (
            <li key={reason.title} className="flex gap-4">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-ink">
                <reason.icon className="size-4" aria-hidden />
              </span>
              <div>
                <p className="font-medium">{reason.title}</p>
                <p className="mt-1 text-sm leading-6 text-muted">{reason.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-2xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <ContactForm defaults={{ name: session?.user.name, email: session?.user.email, topic }} />
      </div>
    </div>
  );
}
