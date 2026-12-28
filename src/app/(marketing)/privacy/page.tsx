import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/marketing/legal-page";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="28 December 2026">
      <p>This policy explains what APIProof collects, why, and what you can do about it.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account data:</strong> your name, email address, a hash of your password (never the password itself), and, if you sign in with GitHub, your GitHub account id.</li>
        <li><strong>Workspace content:</strong> the OpenAPI documents you upload or link, task suites, run results, call traces, and project settings.</li>
        <li><strong>Credentials you add:</strong> model provider API keys, encrypted with AES-256-GCM before storage. APIProof API tokens are stored only as SHA-256 hashes.</li>
        <li><strong>Messages:</strong> what you send through the contact form.</li>
        <li><strong>Operational data:</strong> session records (creation time and browser user agent) and server logs kept for security and debugging.</li>
      </ul>

      <h2>How content is processed</h2>
      <p>
        During a run, the operations from your spec and the text of your tasks are sent to the model providers selected for that project, such as Anthropic, OpenAI, Google or Groq. That happens under your workspace key if you added one, and under ours otherwise. Each provider processes that data under its own API terms. APIProof never calls the API your spec describes. Agents work against a mock that runs inside APIProof.
      </p>

      <h2>Sharing</h2>
      <p>
        Reports are private to your workspace. A report is visible outside it only if you turn on its share link, and turning the link off revokes it. We don't sell personal data and we don't use your content to train models.
      </p>

      <h2>Cookies</h2>
      <p>We set one strictly necessary cookie, an HTTP-only session cookie, while you're signed in. We use no advertising or cross-site tracking cookies.</p>

      <h2>Retention and deletion</h2>
      <p>
        Deleting a project deletes its runs. Deleting your account from Settings deletes your user record, your sessions, and any workspace where you were the only member, including its projects, runs, tokens and keys. Backups expire on a rolling 30-day cycle.
      </p>

      <h2>Contact</h2>
      <p>
        For privacy questions or data requests, use the <Link href="/contact?topic=security">contact form</Link> and choose Security.
      </p>
    </LegalPage>
  );
}
