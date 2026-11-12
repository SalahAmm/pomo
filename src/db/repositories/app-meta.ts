import { eq } from "drizzle-orm";
import type { Database } from "../client";
import { appMeta } from "../schema";

export async function getMeta(db: Database, key: string): Promise<string | null> {
  const rows = await db.select().from(appMeta).where(eq(appMeta.key, key)).limit(1);
  return rows[0]?.value ?? null;
}

export async function setMeta(db: Database, key: string, value: string): Promise<void> {
  await db
    .insert(appMeta)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: appMeta.key,
      set: { value, updatedAt: new Date() },
    });
}

export async function getAllMeta(db: Database): Promise<Record<string, string>> {
  const rows = await db.select().from(appMeta);
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export async function deleteAllMeta(db: Database): Promise<void> {
  await db.delete(appMeta);
}
