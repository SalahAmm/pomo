import "server-only";

import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  getSettings,
  listAllFocusSessions,
  listAllProjects,
  listAllTasks,
  listTasks,
} from "@/db/repositories";
import { buildStreakSummary } from "@/features/streak/streak";
import { todayKey } from "@/lib/dates";
import type { RecentFocusSession } from "./types";

export async function getFocusPageData() {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const today = todayKey(settings.timeZone);

  const [tasks, allTasks, projects, allSessions] = await Promise.all([
    listTasks(db, { view: "all", today }),
    listAllTasks(db),
    listAllProjects(db),
    listAllFocusSessions(db),
  ]);

  const taskNames = new Map(allTasks.map((task) => [task.id, task.title]));
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  const recent: RecentFocusSession[] = allSessions
    .filter((session) => session.mode === "focus")
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 10)
    .map((session) => ({
      id: session.id,
      taskTitle: session.taskId ? (taskNames.get(session.taskId) ?? "Deleted task") : "No task",
      projectName: session.projectId ? (projectNames.get(session.projectId) ?? null) : null,
      status: session.status,
      actualSeconds: session.actualSeconds,
      startedAt: session.startedAt,
    }));

  return {
    settings,
    today,
    tasks,
    recent,
    streak: buildStreakSummary(allSessions, settings.timeZone, today),
  };
}

export type FocusPageData = Awaited<ReturnType<typeof getFocusPageData>>;
