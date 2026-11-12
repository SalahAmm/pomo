import { eq } from "drizzle-orm";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/domain";
import { localTimeZone } from "@/lib/dates";
import type { Database } from "../client";
import { settings } from "../schema";

const SINGLETON = "singleton";

function mergeSettings(stored: Partial<Settings> | null): Settings {
  return {
    ...DEFAULT_SETTINGS,
    timeZone: localTimeZone(),
    ...(stored ?? {}),
  };
}

export async function getSettings(db: Database): Promise<Settings> {
  const rows = await db.select().from(settings).where(eq(settings.id, SINGLETON)).limit(1);
  const row = rows[0];
  if (row) {
    return mergeSettings(row.data);
  }
  const initial = mergeSettings(null);
  const inserted = await db
    .insert(settings)
    .values({ id: SINGLETON, data: initial })
    .onConflictDoNothing()
    .returning();
  if (inserted[0]) {
    return mergeSettings(inserted[0].data);
  }
  const created = await db.select().from(settings).where(eq(settings.id, SINGLETON)).limit(1);
  return mergeSettings(created[0]?.data ?? null);
}

export async function updateSettings(db: Database, patch: Partial<Settings>): Promise<Settings> {
  const current = await getSettings(db);
  const next = { ...current, ...patch };
  await db
    .insert(settings)
    .values({ id: SINGLETON, data: next, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.id,
      set: { data: next, updatedAt: new Date() },
    });
  return next;
}

export async function resetSettings(db: Database): Promise<Settings> {
  await db.delete(settings).where(eq(settings.id, SINGLETON));
  return getSettings(db);
}
