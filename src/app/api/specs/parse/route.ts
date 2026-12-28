import { NextResponse } from "next/server";
import { getConfig } from "@/lib/config";
import { readJson, sessionRoute } from "@/lib/http";
import { lintSpec } from "@/lib/lint/rules";
import { fetchPublicSpec } from "@/lib/spec/fetch-url";
import { parseSpec } from "@/lib/spec/parse";
import { UserError } from "@/lib/errors";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Validates a spec and returns a preview. The raw text comes back so the client can save it unchanged. */
export async function POST(request: Request) {
  return sessionRoute(request, async () => {
    const body = await readJson<{ text?: string; url?: string }>(request);
    const text = body.url ? await fetchPublicSpec(body.url) : body.text || "";
    if (!text.trim()) throw new UserError("Paste a spec, upload a file, or enter a public URL.");
    const config = getConfig();
    if (text.length > config.maxSpecBytes) throw new UserError(`That spec is over the ${Math.round(config.maxSpecBytes / 1000)} KB limit.`, 413);
    const parsed = parseSpec(text);
    return NextResponse.json({
      title: parsed.title,
      version: parsed.version,
      openapi: parsed.openapi,
      operationCount: parsed.operations.length,
      willTrim: parsed.operations.length > config.maxOperations,
      maxOperations: config.maxOperations,
      convertedFrom: parsed.convertedFrom || null,
      warnings: parsed.warnings,
      lintCount: lintSpec(parsed).length,
      operations: parsed.operations.slice(0, 60).map((operation) => ({
        method: operation.method.toUpperCase(),
        path: operation.path,
        summary: operation.summary,
      })),
      specText: text,
    });
  });
}
