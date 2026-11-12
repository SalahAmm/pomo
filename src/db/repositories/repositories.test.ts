// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../client";
import {
  archiveProject,
  createFocusSession,
  createProject,
  createSubtask,
  createTask,
  getCompletedPomodoroCounts,
  getSettings,
  getTimerSnapshot,
  listFocusSessions,
  listProjects,
  listSubtasks,
  listTasks,
  resetAllData,
  saveTimerSnapshot,
  seedExampleData,
  toggleTaskCompleted,
  updateSettings,
  updateSubtask,
} from "./index";

let db: Database;

beforeAll(async () => {
  db = await createDatabase({ dataDir: "memory://" });
});

afterAll(async () => {
  await db.$client.close();
});

beforeEach(async () => {
  await resetAllData(db);
});

describe("repositories", () => {
  it("creates and lists projects, and archives without losing history", async () => {
    const project = await createProject(db, { name: "Deep Work", color: "#E23A2E" });
    expect(project.name).toBe("Deep Work");
    expect(await listProjects(db)).toHaveLength(1);

    await archiveProject(db, project.id);
    expect(await listProjects(db)).toHaveLength(0);
  });

  it("filters today, upcoming, all, and completed tasks", async () => {
    const project = await createProject(db, { name: "Work", color: "#E23A2E" });
    const today = "2026-11-08";
    const todayTask = await createTask(db, {
      title: "Today task",
      projectId: project.id,
      dueDate: today,
      dueTime: "14:30",
      estimatedPomodoros: 2,
    });
    expect(todayTask.dueTime).toBe("14:30");
    const undated = await createTask(db, { title: "Undated task" });
    const upcoming = await createTask(db, {
      title: "Upcoming task",
      dueDate: "2026-11-10",
    });

    const todayTasks = await listTasks(db, { view: "today", today });
    expect(todayTasks.map((task) => task.id).sort()).toEqual([todayTask.id, undated.id].sort());
    expect(todayTasks.find((task) => task.id === todayTask.id)?.project?.name).toBe("Work");

    const upcomingTasks = await listTasks(db, { view: "upcoming", today });
    expect(upcomingTasks.map((task) => task.id)).toEqual([upcoming.id]);

    const allTasks = await listTasks(db, { view: "all", today });
    expect(allTasks).toHaveLength(3);

    await toggleTaskCompleted(db, todayTask.id, true);
    const completed = await listTasks(db, { view: "completed", today });
    expect(completed.map((task) => task.id)).toEqual([todayTask.id]);
  });

  it("manages subtasks and completed pomodoro counts", async () => {
    const task = await createTask(db, { title: "Write" });
    const subtask = await createSubtask(db, task.id, "Outline");
    expect(await listSubtasks(db, task.id)).toHaveLength(1);

    const updated = await updateSubtask(db, subtask.id, { completed: true });
    expect(updated.completed).toBe(true);

    await createFocusSession(db, {
      taskId: task.id,
      projectId: null,
      mode: "focus",
      status: "completed",
      plannedSeconds: 1500,
      actualSeconds: 1500,
      startedAt: new Date("2026-11-08T09:00:00.000Z"),
      endedAt: new Date("2026-11-08T09:25:00.000Z"),
    });
    const counts = await getCompletedPomodoroCounts(db, [task.id]);
    expect(counts.get(task.id)).toBe(1);

    const sessions = await listFocusSessions(db, {
      from: new Date("2026-11-08T00:00:00.000Z"),
      to: new Date("2026-11-08T23:59:59.000Z"),
    });
    expect(sessions).toHaveLength(1);
  });

  it("persists settings and timer state", async () => {
    const settings = await getSettings(db);
    expect(settings.focusMinutes).toBe(25);
    expect(settings.focusEndSound).toBe("chime");
    expect(settings.breakEndSound).toBe("chime");
    const updated = await updateSettings(db, { focusMinutes: 50, breakEndSound: "bowl" });
    expect(updated.focusMinutes).toBe(50);
    expect(updated.breakEndSound).toBe("bowl");

    const timer = await getTimerSnapshot(db);
    expect(timer.status).toBe("idle");
    const saved = await saveTimerSnapshot(db, {
      ...timer,
      status: "running",
      durationSeconds: 3000,
      startedAt: "2026-11-08T09:00:00.000Z",
      endsAt: "2026-11-08T09:50:00.000Z",
      accumulatedSeconds: 0,
    });
    expect(saved.status).toBe("running");
    const reloaded = await getTimerSnapshot(db);
    expect(reloaded.endsAt).toBe("2026-11-08T09:50:00.000Z");
  });

  it("seeds and resets example data", async () => {
    await seedExampleData(db, "UTC");
    expect(await listProjects(db)).toHaveLength(2);
    expect(await listTasks(db, { view: "all" })).toHaveLength(4);

    await resetAllData(db);
    expect(await listProjects(db)).toHaveLength(0);
    expect(await listTasks(db, { view: "all" })).toHaveLength(0);
  });
});
