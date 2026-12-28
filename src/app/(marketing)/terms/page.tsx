import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of service" updated="28 December 2026">
      <p>By creating an account or using APIProof, you agree to these terms.</p>

      <h2>The service</h2>
      <p>
        APIProof evaluates how AI models complete tasks against a mock built from OpenAPI documents you provide. Results measure model behavior against that mock. They don't guarantee how your production API, or any particular agent, will behave.
      </p>

      <h2>Your content</h2>
      <p>
        You keep all rights to the specs, tasks and other content you add. You give us permission to store and process that content only to run the service for you, including sending it to the model providers your projects use. You confirm you're allowed to upload what you upload.
      </p>

      <h2>Acceptable use</h2>
      <ul>
        <li>Don't use APIProof to attack, probe or overload any system, including through spec URLs.</li>
        <li>Don't try to get around plan limits, rate limits or workspace isolation.</li>
        <li>Don't upload content you have no right to share, or content that is unlawful.</li>
        <li>Follow the terms of any model provider whose key you add.</li>
      </ul>

      <h2>Plans and limits</h2>
      <p>
        Each plan has monthly run limits, shown on the <Link href="/pricing">pricing page</Link> and in your workspace settings. Paid plans are billed as agreed in writing. We may change the free plan with 30 days' notice.
      </p>

      <h2>Availability</h2>
      <p>
        We work to keep APIProof available, but it's provided as is, without warranties. Model providers can be slow or unavailable. When that happens, the affected tasks are marked unscored and not counted as failures.
      </p>

      <h2>Liability</h2>
      <p>
        To the extent the law allows, our total liability for any claim is limited to the amount you paid us in the 12 months before it. We aren't liable for indirect or consequential losses.
      </p>

      <h2>Ending your account</h2>
      <p>
        You can delete your account at any time from Settings. We may suspend accounts that break these terms, and will tell you why when we can.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about these terms go through the <Link href="/contact">contact form</Link>.
      </p>
    </LegalPage>
  );
}
