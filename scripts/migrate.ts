import { neon } from "@neondatabase/serverless";
import { runMigrations } from "../src/lib/db/client";

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error("DATABASE_URL is not set. Local development uses the embedded database and migrates itself on start.");
    process.exit(1);
  }
  const sql = neon(databaseUrl);
  await runMigrations(
    {
      exec: async (statement) => {
        await sql.query(statement);
      },
      query: async (text, params) => (await sql.query(text, params)) as Record<string, unknown>[],
    },
    (line) => console.log(line),
  );
  console.log("migrations complete");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
