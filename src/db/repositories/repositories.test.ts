// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type Database } from "../client";
import type { BotDefinition } from "@/lib/domain";
import {
  archiveProject,
  createFocusSession,
  deleteUserMemories,
  ensureBots,
  ensureSquads,
  insertBotDayStats,
  insertChatMessage,
  insertChatQueueEntries,
  listBotDayStats,
  listBotMemories,
  listBots,
  listChatMessages,
  listDueChatQueue,
  listSquads,
  markChatQueueDone,
  touchBotRelationship,
  upsertBotMemories,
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

  it("ensures leaderboard bots idempotently and stores day stats", async () => {
    const definition: BotDefinition = {
      slug: "test-bot",
      name: "Test Bot",
      subject: "Testing",
      color: "#E23A2E",
      trait: "Beep.",
      lifetimeHours: 100,
      personality: {
        archetype: "solid",
        goals: ["Test goal"],
        voice: { verbosity: 0.5, warmth: 0.7, competitiveness: 0.4, humor: 0.5, casualness: 0.5 },
        baseMeanMinutes: 240,
        sigma: 0.3,
        wakeHour: 8,
        sleepHour: 23,
        blockMinutes: [25, 50],
        breakMinutes: [5, 15],
        consistency: 0.8,
        restChance: 0.1,
        weekendFactor: 0.9,
        surgeWeekChance: 0.05,
        slumpWeekChance: 0.1,
        lunchBreakChance: 0.5,
        cramChance: 0,
      },
    };

    const first = await ensureBots(db, [definition]);
    const second = await ensureBots(db, [definition]);
    expect(first).toHaveLength(1);
    expect(second[0]?.id).toBe(first[0]?.id);

    const botId = first[0]!.id;
    const inserted = await insertBotDayStats(db, [
      {
        botId,
        dateKey: "2026-11-07",
        totalSeconds: 3600,
        sessionCount: 2,
        targetSeconds: 7200,
        mood: "normal",
      },
      {
        botId,
        dateKey: "2026-11-08",
        totalSeconds: 0,
        sessionCount: 0,
        targetSeconds: 0,
        mood: "rest",
      },
    ]);
    expect(inserted).toBe(2);

    const again = await insertBotDayStats(db, [
      {
        botId,
        dateKey: "2026-11-07",
        totalSeconds: 9999,
        sessionCount: 9,
        targetSeconds: 7200,
        mood: "cram",
      },
    ]);
    expect(again).toBe(0);

    const rows = await listBotDayStats(db, { botId, fromKey: "2026-11-07", toKey: "2026-11-08" });
    expect(rows.map((r) => r.totalSeconds)).toEqual([3600, 0]);

    await resetAllData(db);
    expect(await listBots(db)).toHaveLength(0);
    expect(await listBotDayStats(db, { botId })).toHaveLength(0);
  });

  it("stores squads, chat queue/messages, and lifetime memories", async () => {
    const squadList = await ensureSquads(db, [
      {
        slug: "test-squad",
        name: "Test Squad",
        motto: "Testing.",
        color: "#234E73",
        requiredHours: 0,
      },
    ]);
    const squad = squadList[0]!;
    await ensureSquads(db, [
      {
        slug: "test-squad",
        name: "Test Squad",
        motto: "Testing.",
        color: "#234E73",
        requiredHours: 0,
      },
    ]);
    expect(await listSquads(db)).toHaveLength(1);

    const [bot] = await ensureBots(db, [
      {
        slug: "chat-bot",
        name: "Chat Bot",
        subject: "Testing",
        color: "#234E73",
        trait: "",
        lifetimeHours: 100,
        personality: {
          archetype: "solid",
          goals: ["Test goal"],
          voice: { verbosity: 0.5, warmth: 0.7, competitiveness: 0.4, humor: 0.5, casualness: 0.5 },
          baseMeanMinutes: 240,
          sigma: 0.3,
          wakeHour: 8,
          sleepHour: 23,
          blockMinutes: [25, 50],
          breakMinutes: [5, 15],
          consistency: 0.8,
          restChance: 0.1,
          weekendFactor: 0.9,
          surgeWeekChance: 0.05,
          slumpWeekChance: 0.1,
          lunchBreakChance: 0.5,
          cramChance: 0,
        },
      },
    ]);
    const botId = bot!.id;

    await insertChatQueueEntries(db, [
      {
        id: "q1",
        scope: "squad",
        squadId: squad.id,
        botId,
        dueAt: new Date("2026-11-08T09:00:00.000Z"),
        kind: "morning-plan",
        context: {},
        dedupeKey: "q-test-1",
        status: "pending",
      },
      {
        id: "q2",
        scope: "squad",
        squadId: squad.id,
        botId,
        dueAt: new Date("2026-11-08T20:00:00.000Z"),
        kind: "wrap",
        context: {},
        dedupeKey: "q-test-1",
        status: "pending",
      },
    ]);
    const due = await listDueChatQueue(db, new Date("2026-11-08T10:00:00.000Z"), 10);
    expect(due).toHaveLength(1);

    const inserted = await insertChatMessage(db, {
      scope: "squad",
      squadId: squad.id,
      botId,
      body: "Morning squad, target today.",
      dedupeKey: "m-test-1",
      createdAt: new Date("2026-11-08T09:00:00.000Z"),
    });
    expect(inserted).not.toBeNull();
    const duplicate = await insertChatMessage(db, {
      scope: "squad",
      squadId: squad.id,
      botId,
      body: "Duplicate should be skipped.",
      dedupeKey: "m-test-1",
    });
    expect(duplicate).toBeNull();
    const messages = await listChatMessages(db, { scope: "squad", squadId: squad.id });
    expect(messages).toHaveLength(1);
    await markChatQueueDone(
      db,
      due.map((d) => d.id),
    );

    await upsertBotMemories(db, [
      {
        botId,
        subjectKind: "user",
        subjectKey: "",
        kind: "exam",
        body: "The user's exam: June 12.",
        importance: 5,
        dedupeKey: "mem-test-1",
      },
      {
        botId,
        subjectKind: "self",
        subjectKey: "",
        kind: "goal",
        body: "Test goal",
        importance: 3,
        dedupeKey: "mem-test-2",
      },
    ]);
    await touchBotRelationship(db, botId, "user", 2);
    await touchBotRelationship(db, botId, "user", 1);
    const memories = await listBotMemories(db, botId);
    expect(memories).toHaveLength(2);

    const forgotten = await deleteUserMemories(db);
    expect(forgotten).toBe(1);
    const remaining = await listBotMemories(db, botId);
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.subjectKind).toBe("self");

    await resetAllData(db);
    expect(await listSquads(db)).toHaveLength(0);
    expect(await listChatMessages(db, { scope: "squad", squadId: squad.id })).toHaveLength(0);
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
