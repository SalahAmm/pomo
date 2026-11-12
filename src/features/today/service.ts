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
import { summarizeStats } from "@/features/stats/aggregate";
import { buildStreakSummary } from "@/features/streak/streak";
import { todayKey, toDateKey } from "@/lib/dates";

export async function getTodayData() {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const now = new Date();
  const today = todayKey(settings.timeZone, now);

  const [tasks, allTasks, projects, allSessions] = await Promise.all([
    listTasks(db, { view: "today", today }),
    listAllTasks(db),
    listAllProjects(db),
    listAllFocusSessions(db),
  ]);

  const sessions = allSessions.filter(
    (session) => toDateKey(new Date(session.startedAt), settings.timeZone) === today,
  );

  const summary = summarizeStats({
    sessions: allSessions,
    tasks: allTasks,
    projects,
    startKey: today,
    endKey: today,
    timeZone: settings.timeZone,
    today,
    dailyGoalMinutes: settings.dailyGoalMinutes,
  });

  const streak = buildStreakSummary(allSessions, settings.timeZone, today);

  const completedToday = allTasks.filter(
    (task) =>
      !task.deletedAt &&
      task.completedAt &&
      toDateKey(new Date(task.completedAt), settings.timeZone) === today,
  ).length;

  const taskNames = new Map(allTasks.map((task) => [task.id, task.title]));
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));

  const sessionRows = sessions
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .map((session) => ({
      ...session,
      taskTitle: session.taskId ? (taskNames.get(session.taskId) ?? "Deleted task") : "No task",
      projectName: session.projectId ? (projectNames.get(session.projectId) ?? null) : null,
    }));

  return {
    settings,
    today,
    now,
    tasks,
    sessions: sessionRows,
    summary,
    streak,
    completedToday,
  };
}

export type TodayData = Awaited<ReturnType<typeof getTodayData>>;
