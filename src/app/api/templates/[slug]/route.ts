import { NextResponse } from "next/server";
import { sessionRoute } from "@/lib/http";
import { loadTemplate } from "@/lib/templates/load";
import { UserError } from "@/lib/errors";

export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  return sessionRoute(request, async () => {
    const { slug } = await context.params;
    const loaded = loadTemplate(slug);
    if (!loaded) throw new UserError("That example spec doesn't exist.", 404);
    return NextResponse.json({ name: loaded.template.name, specText: loaded.specText, tasks: loaded.template.tasks, sourceUrl: loaded.template.sourceUrl });
  });
}
