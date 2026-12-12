import { cache } from "react";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  getSettings,
  listAllFocusSessions,
  listAllProjects,
  listAllTasks,
} from "@/db/repositories";
import { todayKey } from "@/lib/dates";
import type { StatsDataset } from "./compute";

/**
 * Loads the raw Stats dataset once per request. All aggregation happens in
 * the pure builders in compute.ts/aggregate.ts — on the server for the first
 * paint, then in the client shell (memoized) for period/view switches, so
 * tab clicks never trigger another server round-trip.
 */
export const getStatsDataset = cache(async (): Promise<StatsDataset> => {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const today = todayKey(settings.timeZone);
  const [sessions, tasks, projects] = await Promise.all([
    listAllFocusSessions(db),
    listAllTasks(db),
    listAllProjects(db),
  ]);
  return { sessions, tasks, projects, today, settings };
});
