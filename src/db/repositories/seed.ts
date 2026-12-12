import { addDaysToKey, todayKey } from "@/lib/dates";
import { newId } from "@/lib/ids";
import type { Database } from "../client";
import {
  appMeta,
  botDayStats,
  botMemories,
  botRelationships,
  bots,
  chatMessages,
  chatQueue,
  focusSessions,
  friendships,
  projects,
  settings,
  squads,
  subtasks,
  tasks,
  timerState,
} from "../schema";

export async function seedExampleData(db: Database, timeZone: string): Promise<void> {
  const today = todayKey(timeZone);
  const tomorrow = addDaysToKey(today, 1);
  const deepWorkId = newId("prj");
  const personalId = newId("prj");
  const launchTaskId = newId("tsk");
  const tokensTaskId = newId("tsk");
  const planTaskId = newId("tsk");
  const readTaskId = newId("tsk");

  await db.insert(projects).values([
    { id: deepWorkId, name: "Deep Work", color: "#E23A2E", sortOrder: 0 },
    { id: personalId, name: "Personal", color: "#2E6B4F", sortOrder: 1 },
  ]);

  await db.insert(tasks).values([
    {
      id: launchTaskId,
      projectId: deepWorkId,
      title: "Draft the launch brief",
      notes: "Outline the narrative, then tighten the first two sections.",
      estimatedPomodoros: 3,
      dueDate: today,
      sortOrder: 0,
    },
    {
      id: tokensTaskId,
      projectId: deepWorkId,
      title: "Review the design tokens",
      notes: "Check contrast, spacing, and the dark surface ramp.",
      estimatedPomodoros: 2,
      dueDate: today,
      sortOrder: 1,
    },
    {
      id: planTaskId,
      projectId: personalId,
      title: "Plan next week",
      notes: "",
      estimatedPomodoros: 1,
      dueDate: tomorrow,
      sortOrder: 2,
    },
    {
      id: readTaskId,
      projectId: personalId,
      title: "Read for 30 minutes",
      notes: "",
      estimatedPomodoros: 0,
      dueDate: null,
      sortOrder: 3,
    },
  ]);

  await db.insert(subtasks).values([
    {
      id: newId("sub"),
      taskId: launchTaskId,
      title: "Outline the narrative",
      sortOrder: 0,
    },
    {
      id: newId("sub"),
      taskId: launchTaskId,
      title: "Write the first draft",
      sortOrder: 1,
    },
    {
      id: newId("sub"),
      taskId: launchTaskId,
      title: "Tighten the ending",
      sortOrder: 2,
    },
  ]);

  await db
    .insert(appMeta)
    .values({ key: "seeded", value: "1", updatedAt: new Date() })
    .onConflictDoUpdate({ target: appMeta.key, set: { value: "1", updatedAt: new Date() } });
}

export async function resetAllData(db: Database): Promise<void> {
  await db.delete(chatQueue);
  await db.delete(chatMessages);
  await db.delete(botMemories);
  await db.delete(botRelationships);
  await db.delete(friendships);
  await db.delete(botDayStats);
  await db.delete(bots);
  await db.delete(squads);
  await db.delete(timerState);
  await db.delete(focusSessions);
  await db.delete(subtasks);
  await db.delete(tasks);
  await db.delete(projects);
  await db.delete(settings);
  await db.delete(appMeta);
}
