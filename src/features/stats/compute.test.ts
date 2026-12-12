import { describe, expect, it } from "vitest";
import type { FocusSession, Project, Settings, Task } from "@/lib/domain";
import { buildStatsData, buildStatsInsights, type StatsDataset } from "./compute";

const settings: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  popOutOnStart: true,
  miniSize: "standard",
  miniShowTask: true,
  miniShowPips: true,
  miniClickThrough: false,
  soundEnabled: true,
  soundVolume: 0.7,
  focusEndSound: "chime",
  breakEndSound: "chime",
  tickingSound: false,
  ambientPreset: "none",
  ambientVolume: 0.5,
  ambientDuringBreaks: false,
  dailyGoalMinutes: 120,
  weekStartsOn: 1,
  timeZone: "UTC",
  reduceMotion: false,
  leaderboardEnabled: true,
  aiChatEnabled: true,
  botsRememberMe: true,
  aiModelId: "qwen3-1.7b",
};

function session(
  id: string,
  startedAt: string,
  overrides: Partial<FocusSession> = {},
): FocusSession {
  return {
    id,
    taskId: null,
    projectId: null,
    mode: "focus",
    status: "completed",
    plannedSeconds: 1500,
    actualSeconds: 1500,
    startedAt,
    endedAt: startedAt,
    createdAt: startedAt,
    ...overrides,
  };
}

const tasks: Task[] = [
  {
    id: "t1",
    projectId: null,
    title: "Deep work",
    notes: "",
    estimatedPomodoros: 2,
    completedAt: null,
    dueDate: null,
    dueTime: null,
    sortOrder: 0,
    createdAt: "2026-11-01T09:00:00.000Z",
    updatedAt: "2026-11-01T09:00:00.000Z",
    deletedAt: null,
  },
];
const projects: Project[] = [];

const dataset: StatsDataset = {
  sessions: [
    session("s1", "2026-11-03T10:00:00.000Z", { taskId: "t1" }),
    session("s2", "2026-11-03T11:00:00.000Z", { taskId: "t1" }),
    session("s3", "2026-11-04T10:00:00.000Z"),
  ],
  tasks,
  projects,
  today: "2026-11-08",
  settings,
};

describe("buildStatsData", () => {
  it("overview computes period summary, comparison, points, rhythm, and records", () => {
    const data = buildStatsData(dataset, "week", "overview", null);
    expect(data.summary.totalSessions).toBe(3);
    expect(data.comparison).not.toBeNull();
    expect(data.focusPoints.length).toBeGreaterThan(0);
    expect(data.rhythm.weekdays).toHaveLength(7);
    expect(data.records.bestDay?.focusSeconds).toBe(3000);
    expect(data.weeklyTrend).toEqual([]);
    expect(data.streakHistory.weeks).toEqual([]);
  });

  it("trends computes all-time quality, records, and history but skips period summary", () => {
    const data = buildStatsData(dataset, "week", "trends", null);
    expect(data.allTimeSummary.totalSessions).toBe(3);
    expect(data.summary.totalSessions).toBe(0);
    expect(data.streakHistory.weeks).toHaveLength(52);
    expect(data.weeklyTrend).toHaveLength(12);
    expect(data.focusPoints).toEqual([]);
  });

  it("planning computes only the period summary", () => {
    const data = buildStatsData(dataset, "all", "planning", null);
    expect(data.summary.estimateAccuracy?.tasksWithEstimate).toBe(1);
    expect(data.focusPoints).toEqual([]);
    expect(data.weeklyTrend).toEqual([]);
  });
});

describe("buildStatsInsights", () => {
  it("derives weekday, peak window, and best-day readings", () => {
    const data = buildStatsData(dataset, "all", "overview", null);
    const insights = buildStatsInsights(data);
    expect(insights.length).toBeGreaterThanOrEqual(2);
    expect(insights.join(" ")).toContain("Most focus lands on");
    expect(insights.join(" ")).toContain("Best day: Nov 3");
  });

  it("returns no insights for an empty dataset", () => {
    const empty: StatsDataset = {
      sessions: [],
      tasks: [],
      projects: [],
      today: "2026-11-08",
      settings,
    };
    const data = buildStatsData(empty, "week", "overview", null);
    expect(buildStatsInsights(data)).toEqual([]);
  });
});
