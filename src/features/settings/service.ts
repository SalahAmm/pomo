import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  getAllMeta,
  getSettings,
  listAllFocusSessions,
  listAllProjects,
  listAllTasks,
  resetAllData,
  seedExampleData,
  setMeta,
  updateSettings,
} from "@/db/repositories";
import type { Settings } from "@/lib/domain";
import type { SettingsUpdate } from "@/lib/validation";

export const APP_VERSION = "0.1.0";

function supportedTimeZones(current: string): string[] {
  const intl = Intl as unknown as {
    supportedValuesOf?: (key: string) => string[];
  };
  const zones = intl.supportedValuesOf?.("timeZone") ?? [];
  if (!zones.includes(current)) {
    return [current, ...zones];
  }
  return zones;
}

export async function getSettingsPageData() {
  await connection();
  const db = await getDb();
  const [settings, projects, tasks, sessions] = await Promise.all([
    getSettings(db),
    listAllProjects(db),
    listAllTasks(db),
    listAllFocusSessions(db),
  ]);
  return {
    settings,
    timeZones: supportedTimeZones(settings.timeZone),
    version: APP_VERSION,
    counts: {
      projects: projects.length,
      tasks: tasks.length,
      sessions: sessions.length,
    },
  };
}

export async function updateSettingsFromInput(input: SettingsUpdate): Promise<Settings> {
  const db = await getDb();
  if (input.timeZone) {
    try {
      new Intl.DateTimeFormat("en", { timeZone: input.timeZone }).format(new Date());
    } catch {
      throw new Error("Pick a valid time zone");
    }
  }
  return updateSettings(db, input);
}

export async function completeOnboarding(withSamples: boolean): Promise<void> {
  const db = await getDb();
  if (withSamples) {
    const [projects, tasks] = await Promise.all([listAllProjects(db), listAllTasks(db)]);
    if (projects.length === 0 && tasks.length === 0) {
      const settings = await getSettings(db);
      await seedExampleData(db, settings.timeZone);
    }
  }
  await setMeta(db, "onboarded", "1");
}

export async function seedData(): Promise<void> {
  const db = await getDb();
  const [projects, tasks] = await Promise.all([listAllProjects(db), listAllTasks(db)]);
  if (projects.length > 0 || tasks.length > 0) {
    throw new Error("The example set is only added to an empty workspace");
  }
  const settings = await getSettings(db);
  await seedExampleData(db, settings.timeZone);
}

export async function resetEverything(): Promise<void> {
  const db = await getDb();
  await resetAllData(db);
  await setMeta(db, "onboarded", "1");
}

export async function getBackupMeta() {
  const db = await getDb();
  return getAllMeta(db);
}
