import { addDaysToKey, startOfWeekKey, toDateKey } from "@/lib/dates";
import type { FocusSession } from "@/lib/domain";
import { clamp } from "@/lib/format";

export type StreakDayStatus = "active" | "missed" | "pending";
export type StreakTodayStatus = "active" | "at-risk" | "none";
export type StreakTone = "active" | "at-risk" | "none";

export interface StreakDay {
  key: string;
  status: StreakDayStatus;
}

export interface StreakSummary {
  current: number;
  longest: number;
  currentStartKey: string | null;
  longestStartKey: string | null;
  longestEndKey: string | null;
  lastActiveKey: string | null;
  activeDays: number;
  todayStatus: StreakTodayStatus;
  last7Days: StreakDay[];
}

export interface StreakHistoryDay {
  key: string;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
  focusSeconds: number;
  completedPomodoros: number;
}

export interface StreakHistoryWeek {
  key: string;
  days: StreakHistoryDay[];
}

export interface StreakHistory {
  weeks: StreakHistoryWeek[];
  activeDays: number;
  startKey: string;
  endKey: string;
}

export interface StreakStatusCopy {
  label: string;
  message: string;
  cta: string;
  tone: StreakTone;
}

export interface StreakAfterFocus {
  current: number;
  previous: number;
  milestone: number | null;
  wasAtRisk: boolean;
}

export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

function completedDaySet(sessions: FocusSession[], timeZone: string): Set<string> {
  return new Set(
    sessions
      .filter((session) => session.mode === "focus" && session.status === "completed")
      .map((session) => toDateKey(new Date(session.startedAt), timeZone)),
  );
}

function completedFocusTotals(
  sessions: FocusSession[],
  timeZone: string,
): Map<string, { seconds: number; pomodoros: number }> {
  const totals = new Map<string, { seconds: number; pomodoros: number }>();
  for (const session of sessions) {
    if (session.mode !== "focus" || session.status !== "completed") {
      continue;
    }
    const key = toDateKey(new Date(session.startedAt), timeZone);
    const day = totals.get(key) ?? { seconds: 0, pomodoros: 0 };
    day.seconds += Math.max(0, session.actualSeconds);
    day.pomodoros += 1;
    totals.set(key, day);
  }
  return totals;
}

export function buildStreakSummary(
  sessions: FocusSession[],
  timeZone: string,
  today: string,
): StreakSummary {
  const completedDays = completedDaySet(sessions, timeZone);
  const sortedDays = [...completedDays].sort();

  let longest = 0;
  let longestStartKey: string | null = null;
  let longestEndKey: string | null = null;
  let run = 0;
  let runStartKey: string | null = null;
  let previousKey: string | null = null;

  for (const key of sortedDays) {
    if (previousKey && addDaysToKey(previousKey, 1) === key) {
      run += 1;
    } else {
      run = 1;
      runStartKey = key;
    }
    if (run > longest) {
      longest = run;
      longestStartKey = runStartKey;
      longestEndKey = key;
    }
    previousKey = key;
  }

  let current = 0;
  let currentStartKey: string | null = null;
  let cursor = completedDays.has(today) ? today : addDaysToKey(today, -1);
  while (completedDays.has(cursor)) {
    current += 1;
    currentStartKey = cursor;
    cursor = addDaysToKey(cursor, -1);
  }

  const todayStatus: StreakTodayStatus = completedDays.has(today)
    ? "active"
    : current > 0
      ? "at-risk"
      : "none";

  const last7Days: StreakDay[] = Array.from({ length: 7 }, (_, index) => {
    const key = addDaysToKey(today, index - 6);
    return {
      key,
      status: completedDays.has(key) ? "active" : key === today ? "pending" : "missed",
    };
  });

  return {
    current,
    longest,
    currentStartKey: current > 0 ? currentStartKey : null,
    longestStartKey: longest > 0 ? longestStartKey : null,
    longestEndKey: longest > 0 ? longestEndKey : null,
    lastActiveKey: sortedDays[sortedDays.length - 1] ?? null,
    activeDays: completedDays.size,
    todayStatus,
    last7Days,
  };
}

export function buildStreakHistory(
  sessions: FocusSession[],
  timeZone: string,
  today: string,
  weeks = 52,
  weekStartsOn: 0 | 1 = 1,
): StreakHistory {
  const completedDays = completedDaySet(sessions, timeZone);
  const focusTotals = completedFocusTotals(sessions, timeZone);
  const currentWeekStart = startOfWeekKey(today, weekStartsOn);
  const firstWeekStart = addDaysToKey(currentWeekStart, -(weeks - 1) * 7);

  const historyWeeks: StreakHistoryWeek[] = Array.from({ length: weeks }, (_, weekIndex) => {
    const weekStart = addDaysToKey(firstWeekStart, weekIndex * 7);
    return {
      key: weekStart,
      days: Array.from({ length: 7 }, (_, dayIndex) => {
        const key = addDaysToKey(weekStart, dayIndex);
        const totals = focusTotals.get(key);
        return {
          key,
          active: completedDays.has(key),
          isToday: key === today,
          isFuture: key > today,
          focusSeconds: totals?.seconds ?? 0,
          completedPomodoros: totals?.pomodoros ?? 0,
        };
      }),
    };
  });

  return {
    weeks: historyWeeks,
    activeDays: historyWeeks.reduce(
      (total, week) => total + week.days.filter((day) => day.active).length,
      0,
    ),
    startKey: firstWeekStart,
    endKey: today,
  };
}

export type FocusHeatLevel = 0 | 1 | 2 | 3 | 4;

export function focusHeatLevel(focusSeconds: number, goalMinutes: number): FocusHeatLevel {
  if (!(focusSeconds > 0)) {
    return 0;
  }
  if (goalMinutes > 0) {
    const ratio = focusSeconds / (goalMinutes * 60);
    if (ratio < 0.5) return 1;
    if (ratio < 1) return 2;
    if (ratio < 1.5) return 3;
    return 4;
  }
  if (focusSeconds < 30 * 60) return 1;
  if (focusSeconds < 90 * 60) return 2;
  if (focusSeconds < 3 * 60 * 60) return 3;
  return 4;
}

export function nextStreakMilestone(current: number): number | null {
  return STREAK_MILESTONES.find((milestone) => milestone > current) ?? null;
}

export function streakMilestoneProgress(current: number): {
  next: number | null;
  previous: number;
  progress: number;
} {
  const next = nextStreakMilestone(current);
  const previous = [...STREAK_MILESTONES].reverse().find((milestone) => milestone <= current) ?? 0;
  if (!next) {
    return { next: null, previous, progress: 1 };
  }
  return {
    next,
    previous,
    progress: clamp((current - previous) / (next - previous), 0, 1),
  };
}

export function streakStatusCopy(streak: StreakSummary): StreakStatusCopy {
  if (streak.todayStatus === "active") {
    return {
      label: "Today kept",
      message:
        streak.current === 1
          ? "Day one is in the books. Come back tomorrow to make it two."
          : `${streak.current} days in a row. Today is already counted.`,
      cta: "Add another focus",
      tone: "active",
    };
  }
  if (streak.todayStatus === "at-risk") {
    return {
      label: "At risk",
      message: "Yesterday kept the run alive. One focus block today keeps it going.",
      cta: "Keep it alive",
      tone: "at-risk",
    };
  }
  return {
    label: "New",
    message: "Finish one focus session to start a streak.",
    cta: "Start a streak",
    tone: "none",
  };
}

export function nextStreakAfterFocus(
  streak: StreakSummary,
  today: string,
  startedAt: string,
  timeZone: string,
): StreakAfterFocus | null {
  if (streak.todayStatus === "active") {
    return null;
  }
  const startedKey = toDateKey(new Date(startedAt), timeZone);
  if (startedKey !== today) {
    return null;
  }
  const current = streak.current + 1;
  return {
    current,
    previous: streak.current,
    milestone: STREAK_MILESTONES.includes(current as (typeof STREAK_MILESTONES)[number])
      ? current
      : null,
    wasAtRisk: streak.todayStatus === "at-risk",
  };
}
