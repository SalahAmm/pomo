import "server-only";

import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  getMeta,
  getSettings,
  listAllFocusSessions,
  listProjects,
  listTasks,
} from "@/db/repositories";
import { todayKey } from "@/lib/dates";
import type { Project, Settings, TimerSnapshotPayload } from "@/lib/domain";
import { loadTimerPayload } from "@/features/timer/service";
import { buildStreakSummary, type StreakSummary } from "@/features/streak/streak";

export interface ShellTaskOption {
  id: string;
  title: string;
  projectId: string | null;
  projectName: string | null;
  projectColor: string | null;
  estimatedPomodoros: number;
  completedPomodoros: number;
  dueDate: string | null;
}

export interface ShellData {
  settings: Settings;
  projects: Project[];
  projectCounts: Record<string, number>;
  inboxCount: number;
  focusTasks: ShellTaskOption[];
  timer: TimerSnapshotPayload;
  streak: StreakSummary;
  onboarded: boolean;
  today: string;
}

export async function getShellData(): Promise<ShellData> {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const today = todayKey(settings.timeZone);

  const [projects, tasks, timer, onboarded, sessions] = await Promise.all([
    listProjects(db),
    listTasks(db, { view: "all", today }),
    loadTimerPayload(),
    getMeta(db, "onboarded"),
    listAllFocusSessions(db),
  ]);

  const projectCounts: Record<string, number> = {};
  let inboxCount = 0;
  for (const task of tasks) {
    if (task.projectId) {
      projectCounts[task.projectId] = (projectCounts[task.projectId] ?? 0) + 1;
    } else {
      inboxCount += 1;
    }
  }

  const focusTasks: ShellTaskOption[] = tasks.map((task) => ({
    id: task.id,
    title: task.title,
    projectId: task.projectId,
    projectName: task.project?.name ?? null,
    projectColor: task.project?.color ?? null,
    estimatedPomodoros: task.estimatedPomodoros,
    completedPomodoros: task.completedPomodoros,
    dueDate: task.dueDate,
  }));

  const streak = buildStreakSummary(sessions, settings.timeZone, today);

  return {
    settings,
    projects,
    projectCounts,
    inboxCount,
    focusTasks,
    timer,
    streak,
    onboarded: onboarded === "1",
    today,
  };
}
