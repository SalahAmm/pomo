import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  getSettings,
  listAllFocusSessions,
  listAllProjects,
  listAllTasks,
} from "@/db/repositories";
import { todayKey } from "@/lib/dates";
import type { FocusSession, Settings, StatsPeriod, StatsView } from "@/lib/domain";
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
  type PersonalRecords,
  type RhythmStats,
  type StatsSummary,
} from "./aggregate";
import { resolveStatsPeriod, sessionsInRange, type StatsPeriodRange } from "./periods";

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

export async function getStatsData({
  period,
  view,
  dateKey,
}: {
  period: StatsPeriod;
  view: StatsView;
  dateKey: string | null;
}): Promise<StatsData> {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const today = todayKey(settings.timeZone);
  const range = resolveStatsPeriod(period, dateKey, today, settings.weekStartsOn);

  const [sessions, tasks, projects] = await Promise.all([
    listAllFocusSessions(db),
    listAllTasks(db),
    listAllProjects(db),
  ]);

  const summary = summarizeStats({
    sessions,
    tasks,
    projects,
    startKey: range.summaryStartKey,
    endKey: range.summaryEndKey,
    timeZone: settings.timeZone,
    today,
    dailyGoalMinutes: settings.dailyGoalMinutes,
  });

  const allTimeSummary = summarizeStats({
    sessions,
    tasks,
    projects,
    startKey: null,
    endKey: null,
    timeZone: settings.timeZone,
    today,
    dailyGoalMinutes: settings.dailyGoalMinutes,
  });

  const comparison =
    range.comparisonStartKey && range.comparisonEndKey
      ? summarizeStats({
          sessions,
          tasks,
          projects,
          startKey: range.comparisonStartKey,
          endKey: range.comparisonEndKey,
          timeZone: settings.timeZone,
          today,
          dailyGoalMinutes: settings.dailyGoalMinutes,
        })
      : null;

  const allDays = buildDailyStats(sessions, settings.timeZone);
  const streak = buildStreakSummary(sessions, settings.timeZone, today);
  const rhythmSessions = sessionsInRange(
    sessions,
    range.summaryStartKey,
    range.summaryEndKey,
    settings.timeZone,
  );

  let focusPoints: ChartPoint[];
  if (period === "day" && range.startKey) {
    focusPoints = buildHourlyStats(sessions, settings.timeZone, range.startKey);
  } else if (period === "all") {
    focusPoints = buildMonthlyTotals(allDays, today, 12);
  } else if (range.chartStartKey && range.chartEndKey) {
    focusPoints = buildPeriodDays(allDays, range.chartStartKey, range.chartEndKey, today);
  } else {
    focusPoints = [];
  }

  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  const projectMap = new Map(projects.map((project) => [project.id, project]));
  const sessionRows =
    period === "day"
      ? sessionsInRange(sessions, range.summaryStartKey, range.summaryEndKey, settings.timeZone)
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
          })
      : [];

  return {
    summary,
    allTimeSummary,
    comparison,
    focusPoints,
    rhythm: buildRhythm(rhythmSessions, settings.timeZone, settings.weekStartsOn),
    records: buildRecords(allDays, streak, settings.weekStartsOn),
    streak,
    streakHistory: buildStreakHistory(
      sessions,
      settings.timeZone,
      today,
      52,
      settings.weekStartsOn,
    ),
    weeklyTrend: buildWeeklyTrend(allDays, today, 12, settings.weekStartsOn),
    sessionRows,
    range,
    period,
    view,
    dateKey: range.startKey,
    settings,
    today,
  };
}
