"use server";

import { headers } from "next/headers";
import { getDb } from "@/lib/db/client";
import * as schema from "@/lib/db/schema";
import { createStore } from "@/lib/db/store";
import { getConfig } from "@/lib/config";
import { getSession } from "@/lib/auth/session";
import { validateEmail } from "@/lib/auth/accounts";
import { sendEmail } from "@/lib/email";
import { UserError } from "@/lib/errors";
import { field, formAction, type FormState } from "@/lib/forms";
import { clientIpFromHeaders, dayKey, hashIp, newId } from "@/lib/util";

const TOPICS = new Set(["general", "team", "enterprise", "support", "security"]);

export async function submitContact(_previous: FormState, form: FormData): Promise<FormState> {
  return formAction(form, async () => {
    if (field(form, "website")) return { ok: true, message: "Thanks. We'll reply by email." };
    const name = field(form, "name", 120);
    const email = validateEmail(field(form, "email", 254));
    const company = field(form, "company", 120);
    const topic = TOPICS.has(field(form, "topic")) ? field(form, "topic") : "general";
    const message = field(form, "message", 5000);
    if (!name) throw new UserError("Tell us your name.");
    if (message.length < 10) throw new UserError("Add a few more details so we can help.");

    const handle = await getDb();
    const ip = clientIpFromHeaders(await headers());
    const count = await createStore(handle).bumpRate(`contact:${hashIp(ip, getConfig().appSecret || "apiproof")}`, dayKey());
    if (count > 5) throw new UserError("You've sent several messages today. We'll get back to you on the ones we have.", 429);

    const session = await getSession().catch(() => null);
    await handle.db.insert(schema.contactMessages).values({
      id: newId(),
      name,
      email,
      company: company || null,
      topic,
      message,
      userId: session?.user.id || null,
      createdAt: new Date(),
    });
    const inbox = getConfig().contactInbox;
    if (inbox) {
      await sendEmail({
        to: inbox,
        replyTo: email,
        subject: `[APIProof ${topic}] ${name}${company ? ` (${company})` : ""}`,
        text: `${message}\n\nFrom: ${name} <${email}>${company ? `\nCompany: ${company}` : ""}`,
      }).catch((error) => console.error("Contact email failed", error));
    }
    return { ok: true, message: "Thanks. Your message is with the team, and we'll reply by email within one business day." };
  });
}
