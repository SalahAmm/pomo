import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle, type PgliteDatabase } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "./schema";

export type Database = PgliteDatabase<typeof schema> & { $client: PGlite };

const globalForDb = globalThis as unknown as {
  __pomoDb?: Promise<Database>;
};

export function resolveDataDir(): string {
  const configured = process.env.POMO_DATA_DIR;
  return configured
    ? path.resolve(/* turbopackIgnore: true */ process.cwd(), configured)
    : path.join(process.cwd(), ".data", "pglite");
}

export async function createDatabase(options?: {
  dataDir?: string;
  migrationsFolder?: string;
}): Promise<Database> {
  const dataDir = options?.dataDir ?? resolveDataDir();
  if (dataDir !== "memory://") {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const client = new PGlite(dataDir === "memory://" ? undefined : dataDir);
  const db = drizzle(client, { schema }) as Database;
  await migrate(db, {
    migrationsFolder: options?.migrationsFolder ?? path.join(process.cwd(), "drizzle"),
  });
  return db;
}

export function getDb(): Promise<Database> {
  if (!globalForDb.__pomoDb) {
    globalForDb.__pomoDb = createDatabase();
  }
  return globalForDb.__pomoDb;
}

export async function closeDb(): Promise<void> {
  if (!globalForDb.__pomoDb) {
    return;
  }
  const db = await globalForDb.__pomoDb;
  await db.$client.close();
  globalForDb.__pomoDb = undefined;
}
