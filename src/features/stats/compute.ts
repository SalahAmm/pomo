import type { FocusSession, Project, Settings, StatsPeriod, StatsView, Task } from "@/lib/domain";
import { formatMonthDay } from "@/lib/dates";
import { formatMinutes, formatPercent } from "@/lib/format";
import {
  buildStreakHistory,
  buildStreakSummary,
  type StreakHistory,
  type StreakSummary,
} from "@/features/streak/streak";
import {
  buildDailyStats,
  buildHourlyStats,
  buildMonthlyTotals,
  buildPeriodDays,
  buildRecords,
  buildRhythm,
  buildWeeklyTrend,
  summarizeStats,
  type ChartPoint,
  type DayStat,
  type PersonalRecords,
  type RhythmStats,
  type StatsSummary,
} from "./aggregate";
import { resolveStatsPeriod, sessionsInRange, type StatsPeriodRange } from "./periods";

/**
 * Everything the Stats UI needs, loaded once by the server. The client shell
 * computes per-view data from this dataset with the pure builders below, so
 * switching period/view never refetches or recomputes unrelated views.
 */
export interface StatsDataset {
  sessions: FocusSession[];
  tasks: Task[];
  projects: Project[];
  today: string;
  settings: Settings;
}

export interface StatsSessionRow {
  id: string;
  startedAt: string;
  actualSeconds: number;
  plannedSeconds: number;
  status: FocusSession["status"];
  taskTitle: string | null;
  projectName: string | null;
  projectColor: string | null;
}

export interface StatsData {
  summary: StatsSummary;
  allTimeSummary: StatsSummary;
  comparison: StatsSummary | null;
  focusPoints: ChartPoint[];
  rhythm: RhythmStats;
  records: PersonalRecords;
  streak: StreakSummary;
  streakHistory: StreakHistory;
  weeklyTrend: ReturnType<typeof buildWeeklyTrend>;
  sessionRows: StatsSessionRow[];
  range: StatsPeriodRange;
  period: StatsPeriod;
  view: StatsView;
  dateKey: string | null;
  settings: Settings;
  today: string;
}

function emptySummary(): StatsSummary {
  return {
    focusSeconds: 0,
    completedPomodoros: 0,
    totalSessions: 0,
    completedSessions: 0,
    abandonedSessions: 0,
    skippedSessions: 0,
    days: [],
    projects: [],
    tasks: [],
    tasksWithoutEstimate: [],
    estimateAccuracy: null,
    overruns: [],
    activeDays: 0,
    bestDay: null,
    todayFocusSeconds: 0,
    goalProgress: 0,
    averageSessionSeconds: 0,
  };
}

/**
 * Builds only what the active view renders. All-time streak/records are
 * view-independent; period-scoped aggregates are skipped for Trends, and
 * Trends-only aggregates (52-week history, records) are skipped for
 * Overview/Planning.
 */
export function buildStatsData(
  dataset: StatsDataset,
  period: StatsPeriod,
  view: StatsView,
  dateKey: string | null,
  precomputedDays?: DayStat[],
): StatsData {
  const { sessions, tasks, projects, today, settings } = dataset;
  const timeZone = settings.timeZone;
  const range = resolveStatsPeriod(period, dateKey, today, settings.weekStartsOn);
  const streak = buildStreakSummary(sessions, timeZone, today);
  const empty = emptySummary();

  const summarize = (startKey: string | null, endKey: string | null) =>
    summarizeStats({
      sessions,
      tasks,
      projects,
      startKey,
      endKey,
      timeZone,
      today,
      dailyGoalMinutes: settings.dailyGoalMinutes,
    });

  let summary = empty;
  let allTimeSummary = empty;
  let comparison: StatsSummary | null = null;
  let focusPoints: ChartPoint[] = [];
  let rhythm: RhythmStats = { weekdays: [], timeOfDay: [] };
  let records: PersonalRecords = {
    bestDay: null,
    bestWeek: null,
    longestStreak: null,
    mostPomodoros: null,
    activeDays: 0,
  };
  let streakHistory: StreakHistory = { weeks: [], activeDays: 0, startKey: today, endKey: today };
  let weeklyTrend: ReturnType<typeof buildWeeklyTrend> = [];
  let sessionRows: StatsSessionRow[] = [];

  if (view === "overview" || view === "planning") {
    summary = summarize(range.summaryStartKey, range.summaryEndKey);
  }

  if (view === "overview") {
    comparison =
      range.comparisonStartKey && range.comparisonEndKey
        ? summarize(range.comparisonStartKey, range.comparisonEndKey)
        : null;

    const allDays = precomputedDays ?? buildDailyStats(sessions, timeZone);
    records = buildRecords(allDays, streak, settings.weekStartsOn);
    if (period === "day" && range.startKey) {
      focusPoints = buildHourlyStats(sessions, timeZone, range.startKey);
    } else if (period === "all") {
      focusPoints = buildMonthlyTotals(allDays, today, 12);
    } else if (range.chartStartKey && range.chartEndKey) {
      focusPoints = buildPeriodDays(allDays, range.chartStartKey, range.chartEndKey, today);
    }

    const ranged = sessionsInRange(sessions, range.summaryStartKey, range.summaryEndKey, timeZone);
    rhythm = buildRhythm(ranged, timeZone, settings.weekStartsOn);

    if (period === "day") {
      const taskMap = new Map(tasks.map((task) => [task.id, task]));
      const projectMap = new Map(projects.map((project) => [project.id, project]));
      sessionRows = ranged
        .filter((session) => session.mode === "focus")
        .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
        .map((session) => {
          const task = session.taskId ? taskMap.get(session.taskId) : undefined;
          const project = session.projectId ? projectMap.get(session.projectId) : undefined;
          return {
            id: session.id,
            startedAt: session.startedAt,
            actualSeconds: session.actualSeconds,
            plannedSeconds: session.plannedSeconds,
            status: session.status,
            taskTitle: task?.title ?? null,
            projectName: project?.name ?? null,
            projectColor: project?.color ?? null,
          };
        });
    }
  }

  if (view === "trends") {
    const allDays = precomputedDays ?? buildDailyStats(sessions, timeZone);
    allTimeSummary = summarize(null, null);
    records = buildRecords(allDays, streak, settings.weekStartsOn);
    streakHistory = buildStreakHistory(sessions, timeZone, today, 52, settings.weekStartsOn);
    weeklyTrend = buildWeeklyTrend(allDays, today, 12, settings.weekStartsOn);
  }

  return {
    summary,
    allTimeSummary,
    comparison,
    focusPoints,
    rhythm,
    records,
    streak,
    streakHistory,
    weeklyTrend,
    sessionRows,
    range,
    period,
    view,
    dateKey: range.startKey,
    settings,
    today,
  };
}

const WEEKDAY_PLURAL = [
  "Sundays",
  "Mondays",
  "Tuesdays",
  "Wednesdays",
  "Thursdays",
  "Fridays",
  "Saturdays",
];

/**
 * Plain-language readings of the data, shown as insight chips above the
 * charts. Every line is derived from aggregates already on screen; empty
 * datasets produce no insights.
 */
export function buildStatsInsights(
  data: Pick<StatsData, "rhythm" | "records" | "summary">,
): string[] {
  const insights: string[] = [];

  const bestWeekday = data.rhythm.weekdays.reduce(
    (best, day) => (day.focusSeconds > best.focusSeconds ? day : best),
    data.rhythm.weekdays[0] ?? {
      weekday: 1,
      label: "Mon",
      focusSeconds: 0,
      sessions: 0,
      completedPomodoros: 0,
    },
  );
  if (bestWeekday.focusSeconds > 0) {
    insights.push(
      `Most focus lands on ${WEEKDAY_PLURAL[bestWeekday.weekday] ?? bestWeekday.label}s`,
    );
  }

  const peakWindow = data.rhythm.timeOfDay.reduce(
    (best, slot) => (slot.focusSeconds > best.focusSeconds ? slot : best),
    data.rhythm.timeOfDay[0] ?? {
      key: "morning" as const,
      label: "Morning",
      range: "",
      focusSeconds: 0,
      sessions: 0,
    },
  );
  if (peakWindow.focusSeconds > 0) {
    insights.push(`Peak window: ${peakWindow.label} (${peakWindow.range})`);
  }

  if (data.records.bestDay && data.records.bestDay.focusSeconds > 0) {
    insights.push(
      `Best day: ${formatMonthDay(data.records.bestDay.key)} · ${formatMinutes(data.records.bestDay.focusSeconds / 60)}`,
    );
  }

  const accuracy = data.summary.estimateAccuracy;
  if (accuracy && accuracy.tasksWithEstimate >= 3) {
    insights.push(
      `Estimates on target: ${formatPercent(accuracy.accuracy)} across ${accuracy.tasksWithEstimate} tasks`,
    );
  }

  return insights.slice(0, 3);
}
