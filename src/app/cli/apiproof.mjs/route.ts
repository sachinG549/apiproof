import { readFileSync } from "fs";
import path from "path";
import { getConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

/** Serves the CLI with this deployment's origin as its default, so CI needs only a token. */
export function GET() {
  const source = readFileSync(path.join(process.cwd(), "cli", "apiproof.mjs"), "utf8").replace("__APIPROOF_URL__", getConfig().siteUrl);
  return new Response(source, {
    headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "public, max-age=300" },
  });
}
