import { describe, expect, it } from "vitest";
import type { FocusSession, Project, Task } from "@/lib/domain";
import type { StreakSummary } from "@/features/streak/streak";
import {
  buildDailyStats,
  buildHourlyStats,
  buildMonthlyTotals,
  buildPeriodDays,
  buildRecords,
  buildRhythm,
  buildWeeklyTrend,
  summarizeStats,
  type StatsInput,
} from "./aggregate";

const project: Project = {
  id: "p1",
  name: "Deep Work",
  color: "#E23A2E",
  sortOrder: 0,
  archivedAt: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

const task1: Task = {
  id: "t1",
  projectId: "p1",
  title: "Write the brief",
  notes: "",
  estimatedPomodoros: 3,
  completedAt: null,
  dueDate: "2026-11-08",
  dueTime: null,
  sortOrder: 0,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  deletedAt: null,
};

const task2: Task = {
  ...task1,
  id: "t2",
  title: "Plan the week",
  estimatedPomodoros: 1,
  sortOrder: 1,
};

const task3: Task = {
  ...task1,
  id: "t3",
  title: "Read",
  estimatedPomodoros: 0,
  sortOrder: 2,
};

function session(
  id: string,
  startedAt: string,
  actualSeconds: number,
  overrides: Partial<FocusSession> = {},
): FocusSession {
  return {
    id,
    taskId: "t1",
    projectId: "p1",
    mode: "focus",
    status: "completed",
    plannedSeconds: 1500,
    actualSeconds,
    startedAt,
    endedAt: startedAt,
    createdAt: startedAt,
    ...overrides,
  };
}

function input(sessions: FocusSession[], overrides: Partial<StatsInput> = {}): StatsInput {
  return {
    sessions,
    tasks: [task1, task2, task3],
    projects: [project],
    startKey: "2026-11-02",
    endKey: "2026-11-08",
    timeZone: "UTC",
    today: "2026-11-08",
    dailyGoalMinutes: 120,
    ...overrides,
  };
}

describe("summarizeStats", () => {
  it("sums focus time, completed pips, and day buckets", () => {
    const summary = summarizeStats(
      input([
        session("s1", "2026-11-08T09:00:00.000Z", 1500),
        session("s2", "2026-11-08T10:00:00.000Z", 1500),
        session("s3", "2026-11-07T09:00:00.000Z", 600, {
          taskId: "t2",
          status: "abandoned",
        }),
        session("s4", "2026-11-08T09:30:00.000Z", 300, {
          mode: "shortBreak",
          status: "completed",
        }),
      ]),
    );

    expect(summary.focusSeconds).toBe(3600);
    expect(summary.completedPomodoros).toBe(2);
    expect(summary.totalSessions).toBe(3);
    expect(summary.abandonedSessions).toBe(1);
    expect(summary.days).toHaveLength(7);
    expect(summary.days.find((day) => day.key === "2026-11-08")?.focusSeconds).toBe(3000);
    expect(summary.days.find((day) => day.key === "2026-11-07")?.focusSeconds).toBe(600);
    expect(summary.bestDay?.key).toBe("2026-11-08");
    expect(summary.goalProgress).toBeCloseTo(3000 / 7200);
  });

  it("groups sessions by the requested time zone", () => {
    const late = session("s1", "2026-11-09T02:00:00.000Z", 1500);
    const losAngeles = summarizeStats(
      input([late], {
        timeZone: "America/Los_Angeles",
        startKey: "2026-11-08",
        endKey: "2026-11-08",
      }),
    );
    const utc = summarizeStats(
      input([late], {
        timeZone: "UTC",
        startKey: "2026-11-08",
        endKey: "2026-11-08",
      }),
    );
    expect(losAngeles.focusSeconds).toBe(1500);
    expect(utc.focusSeconds).toBe(0);
  });

  it("computes estimate accuracy and overruns", () => {
    const summary = summarizeStats(
      input([
        session("s1", "2026-11-08T09:00:00.000Z", 1500, { taskId: "t1" }),
        session("s2", "2026-11-08T10:00:00.000Z", 1500, { taskId: "t1" }),
        session("s3", "2026-11-08T11:00:00.000Z", 1500, { taskId: "t1" }),
        session("s4", "2026-11-08T12:00:00.000Z", 1500, { taskId: "t1" }),
        session("s5", "2026-11-08T13:00:00.000Z", 1500, { taskId: "t1" }),
        session("s6", "2026-11-08T14:00:00.000Z", 1500, { taskId: "t2" }),
      ]),
    );

    expect(summary.estimateAccuracy).toEqual({
      tasksWithEstimate: 2,
      onTarget: 1,
      accuracy: 0.5,
      planned: 4,
      actual: 6,
    });
    expect(summary.overruns).toHaveLength(1);
    expect(summary.overruns[0]?.taskId).toBe("t1");
    expect(summary.overruns[0]?.overrun).toBe(2);
    expect(summary.tasksWithoutEstimate.map((task) => task.id)).toEqual(["t3"]);
  });
});

describe("buildDailyStats", () => {
  it("aggregates focus sessions by day and ignores breaks", () => {
    const days = buildDailyStats(
      [
        session("s1", "2026-11-08T09:00:00.000Z", 1500),
        session("s2", "2026-11-08T10:00:00.000Z", 600, { status: "abandoned" }),
        session("s3", "2026-11-07T09:00:00.000Z", 300),
        session("s4", "2026-11-08T09:30:00.000Z", 300, {
          mode: "shortBreak",
          status: "completed",
        }),
      ],
      "UTC",
    );

    expect(days.map((day) => day.key)).toEqual(["2026-11-07", "2026-11-08"]);
    expect(days[1]).toMatchObject({
      focusSeconds: 2100,
      completedPomodoros: 1,
      sessions: 2,
    });
  });
});

describe("buildHourlyStats", () => {
  it("builds 24 buckets for the requested day", () => {
    const hours = buildHourlyStats(
      [
        session("s1", "2026-11-08T09:10:00.000Z", 1500),
        session("s2", "2026-11-08T09:40:00.000Z", 600, { status: "abandoned" }),
        session("s3", "2026-11-08T10:00:00.000Z", 900),
        session("s4", "2026-11-07T09:00:00.000Z", 300),
        session("s5", "2026-11-08T10:30:00.000Z", 300, { mode: "shortBreak" }),
      ],
      "UTC",
      "2026-11-08",
    );

    expect(hours).toHaveLength(24);
    expect(hours[9]).toMatchObject({ focusSeconds: 2100, completedPomodoros: 1 });
    expect(hours[10]).toMatchObject({ focusSeconds: 900, completedPomodoros: 1 });
    expect(hours.reduce((total, hour) => total + hour.focusSeconds, 0)).toBe(3000);
  });
});

describe("buildPeriodDays", () => {
  it("fills gaps and marks future days", () => {
    const points = buildPeriodDays(
      [
        { key: "2026-11-02", focusSeconds: 1500, completedPomodoros: 1, sessions: 1 },
        { key: "2026-11-05", focusSeconds: 900, completedPomodoros: 1, sessions: 1 },
      ],
      "2026-11-02",
      "2026-11-08",
      "2026-11-05",
    );

    expect(points).toHaveLength(7);
    expect(points[0]).toMatchObject({ key: "2026-11-02", focusSeconds: 1500 });
    expect(points[2]).toMatchObject({ key: "2026-11-04", focusSeconds: 0 });
    expect(points[5]).toMatchObject({ key: "2026-11-07", isFuture: true });
  });
});

describe("buildMonthlyTotals", () => {
  it("builds the last twelve months including the current month", () => {
    const totals = buildMonthlyTotals(
      [
        { key: "2025-12-31", focusSeconds: 600, completedPomodoros: 1, sessions: 1 },
        { key: "2026-01-01", focusSeconds: 900, completedPomodoros: 1, sessions: 1 },
        { key: "2026-11-05", focusSeconds: 1800, completedPomodoros: 2, sessions: 2 },
      ],
      "2026-11-08",
    );

    expect(totals).toHaveLength(12);
    expect(totals[0]?.key).toBe("2025-12");
    expect(totals.at(-1)?.key).toBe("2026-11");
    expect(totals.find((month) => month.key === "2025-12")?.focusSeconds).toBe(600);
    expect(totals.find((month) => month.key === "2026-01")?.focusSeconds).toBe(900);
    expect(totals.find((month) => month.key === "2026-11")?.focusSeconds).toBe(1800);
  });
});

describe("buildWeeklyTrend", () => {
  it("builds a rolling weekly series ending with the current week", () => {
    const weeks = buildWeeklyTrend(
      [
        { key: "2026-10-26", focusSeconds: 1200, completedPomodoros: 1, sessions: 1 },
        { key: "2026-11-02", focusSeconds: 3600, completedPomodoros: 2, sessions: 2 },
        { key: "2026-11-08", focusSeconds: 1800, completedPomodoros: 1, sessions: 1 },
      ],
      "2026-11-08",
      2,
      1,
    );

    expect(weeks.map((week) => week.key)).toEqual(["2026-10-26", "2026-11-02"]);
    expect(weeks[0]).toMatchObject({
      label: "Oct 26",
      focusSeconds: 1200,
      completedPomodoros: 1,
    });
    expect(weeks[1]).toMatchObject({
      label: "Nov 2",
      focusSeconds: 5400,
      completedPomodoros: 3,
    });
  });
});

describe("buildRhythm", () => {
  it("groups focus time by weekday and time of day", () => {
    const rhythm = buildRhythm(
      [
        session("r1", "2026-11-02T09:00:00.000Z", 1500),
        session("r2", "2026-11-02T14:00:00.000Z", 1800),
        session("r3", "2026-11-03T23:00:00.000Z", 1200),
        session("r4", "2026-11-08T06:00:00.000Z", 900),
        session("r5", "2026-11-02T10:00:00.000Z", 300, { mode: "shortBreak" }),
      ],
      "UTC",
      1,
    );

    expect(rhythm.weekdays.map((day) => day.label)).toEqual([
      "Mon",
      "Tue",
      "Wed",
      "Thu",
      "Fri",
      "Sat",
      "Sun",
    ]);
    expect(rhythm.weekdays.find((day) => day.label === "Mon")).toMatchObject({
      focusSeconds: 3300,
      sessions: 2,
      completedPomodoros: 2,
    });
    expect(rhythm.weekdays.find((day) => day.label === "Sun")).toMatchObject({
      focusSeconds: 900,
      sessions: 1,
    });

    const byTime = Object.fromEntries(
      rhythm.timeOfDay.map((bucket) => [bucket.key, bucket.focusSeconds]),
    );
    expect(byTime).toEqual({
      morning: 2400,
      afternoon: 1800,
      evening: 0,
      night: 1200,
    });
  });
});

describe("buildRecords", () => {
  it("finds all-time best days, weeks, pomodoros, and the longest streak", () => {
    const streak: StreakSummary = {
      current: 2,
      longest: 2,
      currentStartKey: "2026-11-02",
      longestStartKey: "2026-11-02",
      longestEndKey: "2026-11-03",
      lastActiveKey: "2026-11-03",
      activeDays: 4,
      rescuesAvailable: 0,
      rescuedDays: 0,
      todayStatus: "at-risk",
      last7Days: [],
    };

    const records = buildRecords(
      [
        { key: "2026-10-26", focusSeconds: 7200, completedPomodoros: 4, sessions: 4 },
        { key: "2026-10-27", focusSeconds: 1800, completedPomodoros: 1, sessions: 1 },
        { key: "2026-11-02", focusSeconds: 9000, completedPomodoros: 5, sessions: 5 },
        { key: "2026-11-03", focusSeconds: 1800, completedPomodoros: 1, sessions: 1 },
      ],
      streak,
      1,
    );

    expect(records.bestDay?.key).toBe("2026-11-02");
    expect(records.bestWeek).toMatchObject({
      key: "2026-11-02",
      focusSeconds: 10800,
      completedPomodoros: 6,
    });
    expect(records.mostPomodoros?.key).toBe("2026-11-02");
    expect(records.longestStreak).toEqual({
      days: 2,
      startKey: "2026-11-02",
      endKey: "2026-11-03",
    });
    expect(records.activeDays).toBe(4);
  });
});
