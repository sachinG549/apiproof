import { getConfig } from "@/lib/config";

export type EmailResult = { delivered: boolean; previewUrl?: string };

/**
 * Sends through Resend when RESEND_API_KEY is set. Without it, in development, the message is
 * logged and the first link is returned so the UI can show it. In production without a key, it throws.
 */
export async function sendEmail(input: { to: string; subject: string; text: string; link?: string; replyTo?: string }): Promise<EmailResult> {
  const config = getConfig();
  if (!config.resendKey) {
    if (config.production) throw new Error("Email is not configured. Set RESEND_API_KEY.");
    console.info(`[email] to=${input.to} subject="${input.subject}"\n${input.text}`);
    return { delivered: false, previewUrl: input.link };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${config.resendKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: config.emailFrom,
      to: [input.to],
      subject: input.subject,
      text: input.text,
      ...(input.replyTo ? { reply_to: input.replyTo } : {}),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}.`);
  return { delivered: true };
}
