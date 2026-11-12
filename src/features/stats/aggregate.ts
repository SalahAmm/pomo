import { formatInTimeZone } from "date-fns-tz";
import {
  addDaysToKey,
  addMonthsToKey,
  eachDayKey,
  formatMonthDay,
  formatMonthKey,
  startOfMonthKey,
  startOfWeekKey,
  toDateKey,
  weekdayIndexForKey,
} from "@/lib/dates";
import type { FocusSession, Project, Task } from "@/lib/domain";
import type { StreakSummary } from "@/features/streak/streak";
import { clamp } from "@/lib/format";

export interface DayStat {
  key: string;
  focusSeconds: number;
  completedPomodoros: number;
  sessions: number;
}

export interface ProjectStat {
  projectId: string | null;
  name: string;
  color: string;
  focusSeconds: number;
  completedPomodoros: number;
}

export interface TaskStat {
  taskId: string;
  title: string;
  projectId: string | null;
  projectName: string | null;
  estimatedPomodoros: number;
  actualPomodoros: number;
  focusSeconds: number;
  overrun: number;
  hasEstimate: boolean;
}

export interface EstimateAccuracy {
  tasksWithEstimate: number;
  onTarget: number;
  accuracy: number;
  planned: number;
  actual: number;
}

export interface ChartPoint {
  key: string;
  label: string;
  focusSeconds: number;
  completedPomodoros: number;
  isFuture?: boolean;
}

export interface WeekPoint {
  key: string;
  label: string;
  focusSeconds: number;
  completedPomodoros: number;
}

export interface WeekdayRhythm {
  weekday: number;
  label: string;
  focusSeconds: number;
  sessions: number;
  completedPomodoros: number;
}

export type TimeOfDayKey = "morning" | "afternoon" | "evening" | "night";

export interface TimeOfDayRhythm {
  key: TimeOfDayKey;
  label: string;
  range: string;
  focusSeconds: number;
  sessions: number;
}

export interface RhythmStats {
  weekdays: WeekdayRhythm[];
  timeOfDay: TimeOfDayRhythm[];
}

export interface PersonalRecords {
  bestDay: DayStat | null;
  bestWeek: WeekPoint | null;
  longestStreak: {
    days: number;
    startKey: string | null;
    endKey: string | null;
  } | null;
  mostPomodoros: DayStat | null;
  activeDays: number;
}

export interface StatsSummary {
  focusSeconds: number;
  completedPomodoros: number;
  totalSessions: number;
  completedSessions: number;
  abandonedSessions: number;
  skippedSessions: number;
  days: DayStat[];
  projects: ProjectStat[];
  tasks: TaskStat[];
  tasksWithoutEstimate: Task[];
  estimateAccuracy: EstimateAccuracy | null;
  overruns: TaskStat[];
  activeDays: number;
  bestDay: DayStat | null;
  todayFocusSeconds: number;
  goalProgress: number;
  averageSessionSeconds: number;
}

export interface StatsInput {
  sessions: FocusSession[];
  tasks: Task[];
  projects: Project[];
  startKey: string | null;
  endKey: string | null;
  timeZone: string;
  today: string;
  dailyGoalMinutes: number;
}

const NO_PROJECT_COLOR = "#6E6E68";

export function buildDailyStats(sessions: FocusSession[], timeZone: string): DayStat[] {
  const dayMap = new Map<string, DayStat>();

  for (const session of sessions) {
    if (session.mode !== "focus") continue;
    const key = toDateKey(new Date(session.startedAt), timeZone);
    const day = dayMap.get(key) ?? {
      key,
      focusSeconds: 0,
      completedPomodoros: 0,
      sessions: 0,
    };
    day.focusSeconds += session.actualSeconds;
    day.sessions += 1;
    if (session.status === "completed") {
      day.completedPomodoros += 1;
    }
    dayMap.set(key, day);
  }

  return [...dayMap.values()].sort((a, b) => a.key.localeCompare(b.key));
}

export function buildHourlyStats(
  sessions: FocusSession[],
  timeZone: string,
  dateKey: string,
): ChartPoint[] {
  const hours = Array.from({ length: 24 }, (_, hour) => ({
    key: `${dateKey}-${String(hour).padStart(2, "0")}`,
    label: `${String(hour).padStart(2, "0")}:00`,
    focusSeconds: 0,
    completedPomodoros: 0,
  }));

  for (const session of sessions) {
    if (session.mode !== "focus") continue;
    const startedAt = new Date(session.startedAt);
    if (toDateKey(startedAt, timeZone) !== dateKey) continue;
    const hour = Number(formatInTimeZone(startedAt, timeZone, "H"));
    const point = hours[hour];
    if (!point) continue;
    point.focusSeconds += session.actualSeconds;
    if (session.status === "completed") {
      point.completedPomodoros += 1;
    }
  }

  return hours;
}

export function buildPeriodDays(
  days: DayStat[],
  startKey: string,
  endKey: string,
  today: string,
): ChartPoint[] {
  const dayMap = new Map(days.map((day) => [day.key, day]));
  return eachDayKey(startKey, endKey).map((key) => {
    const day = dayMap.get(key);
    return {
      key,
      label: formatMonthDay(key),
      focusSeconds: day?.focusSeconds ?? 0,
      completedPomodoros: day?.completedPomodoros ?? 0,
      isFuture: key > today,
    };
  });
}

export function buildMonthlyTotals(days: DayStat[], today: string, months = 12): ChartPoint[] {
  const currentMonthStart = startOfMonthKey(today);
  const firstMonthStart = addMonthsToKey(currentMonthStart, -(months - 1));
  const totals = new Map<string, Pick<ChartPoint, "focusSeconds" | "completedPomodoros">>();

  for (const day of days) {
    const monthKey = day.key.slice(0, 7);
    if (monthKey < firstMonthStart.slice(0, 7) || monthKey > currentMonthStart.slice(0, 7)) {
      continue;
    }
    const total = totals.get(monthKey) ?? { focusSeconds: 0, completedPomodoros: 0 };
    total.focusSeconds += day.focusSeconds;
    total.completedPomodoros += day.completedPomodoros;
    totals.set(monthKey, total);
  }

  return Array.from({ length: months }, (_, index) => {
    const key = addMonthsToKey(firstMonthStart, index).slice(0, 7);
    const total = totals.get(key) ?? { focusSeconds: 0, completedPomodoros: 0 };
    return {
      key,
      label: formatMonthKey(key).split(" ")[0] ?? key,
      ...total,
    };
  });
}

export function buildWeeklyTrend(
  days: DayStat[],
  today: string,
  weeks = 12,
  weekStartsOn: 0 | 1 = 1,
): WeekPoint[] {
  const dayMap = new Map(days.map((day) => [day.key, day]));
  const currentWeekStart = startOfWeekKey(today, weekStartsOn);

  return Array.from({ length: weeks }, (_, index) => {
    const key = addDaysToKey(currentWeekStart, (index - (weeks - 1)) * 7);
    let focusSeconds = 0;
    let completedPomodoros = 0;

    for (let offset = 0; offset < 7; offset += 1) {
      const day = dayMap.get(addDaysToKey(key, offset));
      focusSeconds += day?.focusSeconds ?? 0;
      completedPomodoros += day?.completedPomodoros ?? 0;
    }

    return {
      key,
      label: formatMonthDay(key),
      focusSeconds,
      completedPomodoros,
    };
  });
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

const TIME_OF_DAY = [
  { key: "morning", label: "Morning", range: "05–11", start: 5, end: 12 },
  { key: "afternoon", label: "Afternoon", range: "12–16", start: 12, end: 17 },
  { key: "evening", label: "Evening", range: "17–21", start: 17, end: 22 },
  { key: "night", label: "Night", range: "22–04", start: 22, end: 5 },
] as const;

export function buildRhythm(
  sessions: FocusSession[],
  timeZone: string,
  weekStartsOn: 0 | 1 = 1,
): RhythmStats {
  const weekdayOrder = Array.from({ length: 7 }, (_, index) => (index + weekStartsOn) % 7);
  const weekdays = new Map<number, WeekdayRhythm>(
    weekdayOrder.map((weekday) => [
      weekday,
      {
        weekday,
        label: WEEKDAY_LABELS[weekday]!,
        focusSeconds: 0,
        sessions: 0,
        completedPomodoros: 0,
      },
    ]),
  );
  const timeOfDay = new Map<TimeOfDayKey, TimeOfDayRhythm>(
    TIME_OF_DAY.map((bucket) => [
      bucket.key,
      {
        key: bucket.key,
        label: bucket.label,
        range: bucket.range,
        focusSeconds: 0,
        sessions: 0,
      },
    ]),
  );

  for (const session of sessions) {
    if (session.mode !== "focus") continue;
    const startedAt = new Date(session.startedAt);
    const key = toDateKey(startedAt, timeZone);
    const weekday = weekdays.get(weekdayIndexForKey(key));
    if (weekday) {
      weekday.focusSeconds += session.actualSeconds;
      weekday.sessions += 1;
      if (session.status === "completed") {
        weekday.completedPomodoros += 1;
      }
    }

    const hour = Number(formatInTimeZone(startedAt, timeZone, "H"));
    const bucket = TIME_OF_DAY.find((item) =>
      item.start < item.end
        ? hour >= item.start && hour < item.end
        : hour >= item.start || hour < item.end,
    );
    const timeStat = bucket ? timeOfDay.get(bucket.key) : undefined;
    if (timeStat) {
      timeStat.focusSeconds += session.actualSeconds;
      timeStat.sessions += 1;
    }
  }

  return {
    weekdays: weekdayOrder.map((weekday) => weekdays.get(weekday)!),
    timeOfDay: TIME_OF_DAY.map((bucket) => timeOfDay.get(bucket.key)!),
  };
}

export function buildRecords(
  days: DayStat[],
  streak: StreakSummary,
  weekStartsOn: 0 | 1 = 1,
): PersonalRecords {
  let bestDay: DayStat | null = null;
  let mostPomodoros: DayStat | null = null;
  const weekMap = new Map<string, WeekPoint>();

  for (const day of days) {
    if (day.focusSeconds > 0 && (!bestDay || day.focusSeconds > bestDay.focusSeconds)) {
      bestDay = day;
    }
    if (
      day.completedPomodoros > 0 &&
      (!mostPomodoros || day.completedPomodoros > mostPomodoros.completedPomodoros)
    ) {
      mostPomodoros = day;
    }

    const weekKey = startOfWeekKey(day.key, weekStartsOn);
    const week = weekMap.get(weekKey) ?? {
      key: weekKey,
      label: formatMonthDay(weekKey),
      focusSeconds: 0,
      completedPomodoros: 0,
    };
    week.focusSeconds += day.focusSeconds;
    week.completedPomodoros += day.completedPomodoros;
    weekMap.set(weekKey, week);
  }

  const bestWeek = [...weekMap.values()].reduce<WeekPoint | null>((best, week) => {
    if (week.focusSeconds <= 0) return best;
    if (!best || week.focusSeconds > best.focusSeconds) return week;
    return best;
  }, null);

  return {
    bestDay,
    bestWeek,
    longestStreak:
      streak.longest > 0
        ? {
            days: streak.longest,
            startKey: streak.longestStartKey,
            endKey: streak.longestEndKey,
          }
        : null,
    mostPomodoros,
    activeDays: days.filter((day) => day.focusSeconds > 0).length,
  };
}

export function summarizeStats(input: StatsInput): StatsSummary {
  const { sessions, tasks, projects, startKey, endKey, timeZone, today, dailyGoalMinutes } = input;
  const taskMap = new Map(tasks.map((task) => [task.id, task]));
  const projectMap = new Map(projects.map((project) => [project.id, project]));

  const focusSessions = sessions.filter((session) => session.mode === "focus");
  const inRange = (session: FocusSession): boolean => {
    const key = toDateKey(new Date(session.startedAt), timeZone);
    if (startKey && key < startKey) return false;
    if (endKey && key > endKey) return false;
    return true;
  };

  const ranged = focusSessions.filter(inRange);

  let focusSeconds = 0;
  let completedPomodoros = 0;
  let completedSessions = 0;
  let abandonedSessions = 0;
  let skippedSessions = 0;

  const dayMap = new Map<string, DayStat>();
  const projectStats = new Map<string | null, ProjectStat>();
  const taskStats = new Map<string, TaskStat>();

  for (const session of ranged) {
    const key = toDateKey(new Date(session.startedAt), timeZone);
    focusSeconds += session.actualSeconds;
    if (session.status === "completed") {
      completedPomodoros += 1;
      completedSessions += 1;
    } else if (session.status === "abandoned") {
      abandonedSessions += 1;
    } else {
      skippedSessions += 1;
    }

    const day = dayMap.get(key) ?? {
      key,
      focusSeconds: 0,
      completedPomodoros: 0,
      sessions: 0,
    };
    day.focusSeconds += session.actualSeconds;
    day.sessions += 1;
    if (session.status === "completed") {
      day.completedPomodoros += 1;
    }
    dayMap.set(key, day);

    const projectId = session.projectId;
    const project = projectId ? projectMap.get(projectId) : null;
    const projectKey = projectId ?? null;
    const projectStat = projectStats.get(projectKey) ?? {
      projectId: projectKey,
      name: project?.name ?? "No project",
      color: project?.color ?? NO_PROJECT_COLOR,
      focusSeconds: 0,
      completedPomodoros: 0,
    };
    projectStat.focusSeconds += session.actualSeconds;
    if (session.status === "completed") {
      projectStat.completedPomodoros += 1;
    }
    projectStats.set(projectKey, projectStat);

    if (session.taskId) {
      const task = taskMap.get(session.taskId);
      const taskStat = taskStats.get(session.taskId) ?? {
        taskId: session.taskId,
        title: task?.title ?? "Deleted task",
        projectId: task?.projectId ?? projectId,
        projectName: task?.projectId
          ? (projectMap.get(task.projectId)?.name ?? null)
          : (project?.name ?? null),
        estimatedPomodoros: task?.estimatedPomodoros ?? 0,
        actualPomodoros: 0,
        focusSeconds: 0,
        overrun: 0,
        hasEstimate: (task?.estimatedPomodoros ?? 0) > 0,
      };
      taskStat.focusSeconds += session.actualSeconds;
      if (session.status === "completed") {
        taskStat.actualPomodoros += 1;
      }
      taskStat.overrun =
        taskStat.estimatedPomodoros > 0
          ? Math.max(0, taskStat.actualPomodoros - taskStat.estimatedPomodoros)
          : 0;
      taskStats.set(session.taskId, taskStat);
    }
  }

  const totalSessions = ranged.length;
  const dayKeys =
    startKey && endKey
      ? eachDayKey(startKey, endKey)
      : focusSessions.length > 0
        ? eachDayKey([...dayMap.keys()].sort()[0] ?? today, today)
        : [];

  const days: DayStat[] = dayKeys.map(
    (key) =>
      dayMap.get(key) ?? {
        key,
        focusSeconds: 0,
        completedPomodoros: 0,
        sessions: 0,
      },
  );

  const tasksWithEstimate = [...taskStats.values()].filter(
    (task) => task.hasEstimate && task.actualPomodoros > 0,
  );
  const onTarget = tasksWithEstimate.filter((task) => {
    const tolerance = Math.max(1, Math.round(task.estimatedPomodoros * 0.2));
    return Math.abs(task.actualPomodoros - task.estimatedPomodoros) <= tolerance;
  }).length;

  const estimateAccuracy: EstimateAccuracy | null =
    tasksWithEstimate.length > 0
      ? {
          tasksWithEstimate: tasksWithEstimate.length,
          onTarget,
          accuracy: onTarget / tasksWithEstimate.length,
          planned: tasksWithEstimate.reduce((sum, task) => sum + task.estimatedPomodoros, 0),
          actual: tasksWithEstimate.reduce((sum, task) => sum + task.actualPomodoros, 0),
        }
      : null;

  const todayFocusSeconds = focusSessions
    .filter((session) => toDateKey(new Date(session.startedAt), timeZone) === today)
    .reduce((sum, session) => sum + session.actualSeconds, 0);

  const activeDays = days.filter((day) => day.focusSeconds > 0).length;

  const bestDay = days.reduce<DayStat | null>((best, day) => {
    if (day.focusSeconds <= 0) return best;
    if (!best || day.focusSeconds > best.focusSeconds) return day;
    return best;
  }, null);

  return {
    focusSeconds,
    completedPomodoros,
    totalSessions,
    completedSessions,
    abandonedSessions,
    skippedSessions,
    days,
    projects: [...projectStats.values()].sort((a, b) => b.focusSeconds - a.focusSeconds),
    tasks: [...taskStats.values()].sort((a, b) => b.focusSeconds - a.focusSeconds),
    tasksWithoutEstimate: tasks
      .filter((task) => !task.completedAt && !task.deletedAt && task.estimatedPomodoros === 0)
      .sort((a, b) => a.sortOrder - b.sortOrder),
    estimateAccuracy,
    overruns: [...taskStats.values()]
      .filter((task) => task.overrun > 0)
      .sort((a, b) => b.overrun - a.overrun),
    activeDays,
    bestDay,
    todayFocusSeconds,
    goalProgress:
      dailyGoalMinutes > 0 ? clamp(todayFocusSeconds / (dailyGoalMinutes * 60), 0, 1) : 0,
    averageSessionSeconds: totalSessions > 0 ? focusSeconds / totalSessions : 0,
  };
}
