import { readFileSync, readdirSync, mkdirSync } from "fs";
import path from "path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import * as schema from "@/lib/db/schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export type DbHandle = {
  db: Db;
  kind: "postgres" | "embedded";
  /** Runs raw SQL and returns rows, with the same shape on both drivers. */
  rows: <T = Record<string, unknown>>(query: SQL) => Promise<T[]>;
  close?: () => Promise<void>;
};

const cache = globalThis as typeof globalThis & { __apiproofDb?: Promise<DbHandle> };

export function getDb(): Promise<DbHandle> {
  if (!cache.__apiproofDb) {
    cache.__apiproofDb = connect().catch((error) => {
      cache.__apiproofDb = undefined;
      throw error;
    });
  }
  return cache.__apiproofDb;
}

async function connect(): Promise<DbHandle> {
  const url = process.env.DATABASE_URL;
  if (url) return connectNeon(url);
  if (process.env.NODE_ENV === "production" && process.env.APIPROOF_EMBEDDED_DB !== "1") {
    throw new Error("DATABASE_URL is required in production. Set it to a Postgres (Neon) connection string.");
  }
  const dir = process.env.APIPROOF_DATA_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  return createEmbeddedDb(dir);
}

async function connectNeon(url: string): Promise<DbHandle> {
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  const client = neon(url);
  const db = drizzle(client, { schema }) as unknown as Db;
  return {
    db,
    kind: "postgres",
    rows: async <T,>(query: SQL) => normalizeRows<T>(await db.execute(query)),
  };
}

/** In-process Postgres. `dataDir` undefined means in-memory (tests). */
export async function createEmbeddedDb(dataDir?: string): Promise<DbHandle> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const client = dataDir ? new PGlite(dataDir) : new PGlite();
  await client.waitReady;
  await runMigrations({
    exec: async (text) => {
      await client.exec(text);
    },
    query: async (text, params) => (await client.query<Record<string, unknown>>(text, params)).rows,
  });
  const db = drizzle(client, { schema }) as unknown as Db;
  return {
    db,
    kind: "embedded",
    rows: async <T,>(query: SQL) => normalizeRows<T>(await db.execute(query)),
    close: () => client.close(),
  };
}

function normalizeRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === "object" && "rows" in result && Array.isArray((result as { rows: unknown }).rows)) {
    return (result as { rows: T[] }).rows;
  }
  return [];
}

export type MigrationAdapter = {
  exec: (statement: string) => Promise<void>;
  query: (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;
};

/** Applies drizzle/*.sql in order, once each. Shared by the CLI migrator and the embedded database. */
export async function runMigrations(adapter: MigrationAdapter, log: (line: string) => void = () => {}): Promise<void> {
  await adapter.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations (id text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())",
  );
  const dir = path.join(process.cwd(), "drizzle");
  const files = readdirSync(dir)
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    const applied = await adapter.query("SELECT id FROM schema_migrations WHERE id = $1", [file]);
    if (applied.length) {
      log(`skip ${file}`);
      continue;
    }
    const statements = readFileSync(path.join(dir, file), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter(Boolean);
    for (const statement of statements) await adapter.exec(statement);
    await adapter.query("INSERT INTO schema_migrations (id) VALUES ($1)", [file]);
    log(`applied ${file}`);
  }
}
