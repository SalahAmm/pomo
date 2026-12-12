import { describe, expect, it } from "vitest";
import type { FocusSession } from "@/lib/domain";
import {
  buildStreakHistory,
  buildStreakSummary,
  focusHeatLevel,
  nextStreakAfterFocus,
  nextStreakMilestone,
  STREAK_MILESTONES,
  streakMilestoneProgress,
  streakStatusCopy,
} from "./streak";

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

describe("buildStreakSummary", () => {
  it("requires one completed focus per local day", () => {
    const streak = buildStreakSummary(
      [
        session("s1", "2026-11-08T09:00:00.000Z"),
        session("s2", "2026-11-08T10:00:00.000Z"),
        session("s3", "2026-11-07T09:00:00.000Z"),
        session("s4", "2026-11-06T09:00:00.000Z", {
          status: "abandoned",
        }),
      ],
      "UTC",
      "2026-11-08",
    );

    expect(streak.current).toBe(2);
    expect(streak.longest).toBe(2);
    expect(streak.todayStatus).toBe("active");
    expect(streak.last7Days.at(-1)).toEqual({ key: "2026-11-08", status: "active" });
  });

  it("uses the configured time zone for day boundaries", () => {
    const streak = buildStreakSummary(
      [session("s1", "2026-11-09T02:00:00.000Z")],
      "America/Los_Angeles",
      "2026-11-08",
    );

    expect(streak.current).toBe(1);
    expect(streak.todayStatus).toBe("active");
  });

  it("keeps yesterday's run alive until today is missed", () => {
    const streak = buildStreakSummary(
      [
        session("s1", "2026-11-07T09:00:00.000Z"),
        session("s2", "2026-11-06T09:00:00.000Z"),
        session("s3", "2026-11-05T09:00:00.000Z"),
      ],
      "UTC",
      "2026-11-08",
    );

    expect(streak.current).toBe(3);
    expect(streak.todayStatus).toBe("at-risk");
    expect(streak.currentStartKey).toBe("2026-11-05");
    expect(streak.last7Days.at(-1)).toEqual({ key: "2026-11-08", status: "pending" });
  });

  it("breaks the current run after a missed day and keeps the longest run", () => {
    const streak = buildStreakSummary(
      [
        session("s1", "2026-10-25T09:00:00.000Z"),
        session("s2", "2026-10-26T09:00:00.000Z"),
        session("s3", "2026-10-27T09:00:00.000Z"),
        session("s4", "2026-10-28T09:00:00.000Z"),
        session("s5", "2026-10-29T09:00:00.000Z"),
        session("s6", "2026-10-30T09:00:00.000Z"),
        session("s7", "2026-11-06T09:00:00.000Z"),
        session("s8", "2026-11-07T09:00:00.000Z"),
        session("s9", "2026-11-08T09:00:00.000Z"),
      ],
      "UTC",
      "2026-11-08",
    );

    expect(streak.current).toBe(3);
    expect(streak.longest).toBe(6);
    expect(streak.longestStartKey).toBe("2026-10-25");
    expect(streak.longestEndKey).toBe("2026-10-30");
    expect(streak.activeDays).toBe(9);
    expect(streak.todayStatus).toBe("active");
  });

  it("returns no current streak when yesterday is empty", () => {
    const streak = buildStreakSummary(
      [session("s1", "2026-11-05T09:00:00.000Z"), session("s2", "2026-11-06T09:00:00.000Z")],
      "UTC",
      "2026-11-08",
    );

    expect(streak.current).toBe(0);
    expect(streak.longest).toBe(2);
    expect(streak.todayStatus).toBe("none");
    expect(streak.currentStartKey).toBeNull();
  });
});

describe("rescues", () => {
  function consecutiveDays(startKey: string, count: number): FocusSession[] {
    return Array.from({ length: count }, (_, index) => {
      const date = new Date(`${startKey}T09:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + index);
      return session(`d${index}`, date.toISOString());
    });
  }

  it("earns a rescue after 7 completed days and auto-rescues one missed day", () => {
    const streak = buildStreakSummary(
      [...consecutiveDays("2026-11-01", 7), session("later", "2026-11-09T09:00:00.000Z")],
      "UTC",
      "2026-11-09",
    );

    expect(streak.current).toBe(9);
    expect(streak.longest).toBe(9);
    expect(streak.activeDays).toBe(8);
    expect(streak.rescuedDays).toBe(1);
    expect(streak.rescuesAvailable).toBe(0);
    expect(streak.last7Days).toContainEqual({ key: "2026-11-08", status: "rescued" });
  });

  it("holds at most one rescue token", () => {
    const streak = buildStreakSummary(
      [...consecutiveDays("2026-11-01", 14), session("later", "2026-11-16T09:00:00.000Z")],
      "UTC",
      "2026-11-16",
    );

    // Earned at day 7 and day 14 but capped at 1; spent on Nov 15.
    expect(streak.current).toBe(16);
    expect(streak.rescuedDays).toBe(1);
    expect(streak.rescuesAvailable).toBe(0);
  });

  it("breaks the run on the second consecutive missed day", () => {
    const streak = buildStreakSummary(
      [...consecutiveDays("2026-11-01", 7), session("later", "2026-11-10T09:00:00.000Z")],
      "UTC",
      "2026-11-10",
    );

    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(8);
    expect(streak.rescuedDays).toBe(1);
  });

  it("marks rescued days in history without counting them active, and copy mentions the rescue", () => {
    const sessions = [
      ...consecutiveDays("2026-11-01", 7),
      session("later", "2026-11-09T09:00:00.000Z"),
    ];
    const history = buildStreakHistory(sessions, "UTC", "2026-11-09", 2, 1);
    const days = history.weeks.flatMap((week) => week.days);
    expect(days.find((day) => day.key === "2026-11-08")).toMatchObject({
      active: false,
      rescuedDay: true,
    });

    const atRisk = buildStreakSummary(consecutiveDays("2026-11-01", 7), "UTC", "2026-11-08");
    expect(atRisk.rescuesAvailable).toBe(1);
    expect(streakStatusCopy(atRisk).message).toContain("rescue covers one missed day");
  });
});

describe("buildStreakHistory", () => {
  it("builds complete weeks ending with the current week", () => {
    const history = buildStreakHistory(
      [session("s1", "2026-11-05T09:00:00.000Z")],
      "UTC",
      "2026-11-05",
      4,
      1,
    );

    expect(history.weeks).toHaveLength(4);
    expect(history.weeks[0]?.key).toBe("2026-10-12");
    expect(history.weeks.at(-1)?.key).toBe("2026-11-02");
    expect(history.weeks.flatMap((week) => week.days)).toHaveLength(28);
    expect(
      history.weeks.flatMap((week) => week.days).find((day) => day.key === "2026-11-05"),
    ).toMatchObject({
      active: true,
      isToday: true,
      isFuture: false,
      focusSeconds: 1500,
      completedPomodoros: 1,
    });
    expect(
      history.weeks.flatMap((week) => week.days).find((day) => day.key === "2026-11-06"),
    ).toMatchObject({ active: false, isFuture: true, focusSeconds: 0, completedPomodoros: 0 });
    expect(history.activeDays).toBe(1);
  });

  it("sums completed focus time by day and ignores abandoned sessions", () => {
    const history = buildStreakHistory(
      [
        session("s1", "2026-11-05T09:00:00.000Z", { actualSeconds: 1500 }),
        session("s2", "2026-11-05T10:00:00.000Z", { actualSeconds: 600 }),
        session("s3", "2026-11-05T11:00:00.000Z", {
          status: "abandoned",
          actualSeconds: 900,
        }),
        session("s4", "2026-11-05T12:00:00.000Z", {
          mode: "shortBreak",
          actualSeconds: 300,
        }),
      ],
      "UTC",
      "2026-11-05",
      1,
      1,
    );

    const day = history.weeks
      .flatMap((week) => week.days)
      .find((candidate) => candidate.key === "2026-11-05");

    expect(day).toMatchObject({
      active: true,
      focusSeconds: 2100,
      completedPomodoros: 2,
    });
  });

  it("counts only days inside the history window", () => {
    const history = buildStreakHistory(
      [session("s1", "2025-01-05T09:00:00.000Z"), session("s2", "2026-11-05T09:00:00.000Z")],
      "UTC",
      "2026-11-05",
      4,
      1,
    );

    expect(history.activeDays).toBe(1);
  });
});

describe("focusHeatLevel", () => {
  it("scales completed focus against the daily goal", () => {
    expect(focusHeatLevel(0, 120)).toBe(0);
    expect(focusHeatLevel(30 * 60, 120)).toBe(1);
    expect(focusHeatLevel(60 * 60, 120)).toBe(2);
    expect(focusHeatLevel(120 * 60, 120)).toBe(3);
    expect(focusHeatLevel(180 * 60, 120)).toBe(4);
  });

  it("falls back to fixed thresholds without a goal", () => {
    expect(focusHeatLevel(10 * 60, 0)).toBe(1);
    expect(focusHeatLevel(60 * 60, 0)).toBe(2);
    expect(focusHeatLevel(120 * 60, 0)).toBe(3);
    expect(focusHeatLevel(3 * 60 * 60, 0)).toBe(4);
  });
});

describe("milestones", () => {
  it("finds the next milestone and progress between marks", () => {
    expect(STREAK_MILESTONES).toEqual([3, 7, 14, 30, 60, 100, 365]);
    expect(nextStreakMilestone(0)).toBe(3);
    expect(nextStreakMilestone(7)).toBe(14);
    expect(nextStreakMilestone(365)).toBeNull();
    expect(streakMilestoneProgress(4)).toEqual({ next: 7, previous: 3, progress: 0.25 });
    expect(streakMilestoneProgress(400)).toEqual({ next: null, previous: 365, progress: 1 });
  });

  it("computes the expected streak after a completed focus", () => {
    const atRisk = buildStreakSummary(
      [session("s1", "2026-11-07T09:00:00.000Z")],
      "UTC",
      "2026-11-08",
    );
    expect(nextStreakAfterFocus(atRisk, "2026-11-08", "2026-11-08T10:00:00.000Z", "UTC")).toEqual({
      current: 2,
      previous: 1,
      milestone: null,
      wasAtRisk: true,
    });

    const active = buildStreakSummary(
      [session("s1", "2026-11-08T09:00:00.000Z")],
      "UTC",
      "2026-11-08",
    );
    expect(
      nextStreakAfterFocus(active, "2026-11-08", "2026-11-08T10:00:00.000Z", "UTC"),
    ).toBeNull();
    expect(
      nextStreakAfterFocus(atRisk, "2026-11-08", "2026-11-09T00:30:00.000Z", "UTC"),
    ).toBeNull();
  });

  it("returns streak copy and milestone status", () => {
    const none = buildStreakSummary([], "UTC", "2026-11-08");
    expect(streakStatusCopy(none)).toMatchObject({ label: "New", tone: "none" });

    const active = buildStreakSummary(
      [session("s1", "2026-11-08T09:00:00.000Z")],
      "UTC",
      "2026-11-08",
    );
    expect(streakStatusCopy(active)).toMatchObject({ label: "Today kept", tone: "active" });
  });
});
