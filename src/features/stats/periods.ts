import {
  addDaysToKey,
  addMonthsToKey,
  eachDayKey,
  endOfMonthKey,
  formatDateKeyLong,
  formatMonthDay,
  formatMonthKey,
  startOfMonthKey,
  startOfWeekKey,
  toDateKey,
} from "@/lib/dates";
import {
  LEGACY_RANGE_TO_PERIOD,
  type FocusSession,
  type RangePreset,
  type StatsPeriod,
  type StatsView,
} from "@/lib/domain";
import { rangePresetSchema, statsPeriodSchema, statsViewSchema } from "@/lib/validation";

export const DEFAULT_STATS_PERIOD: StatsPeriod = "week";
export const DEFAULT_STATS_VIEW: StatsView = "overview";

export interface StatsParams {
  period: StatsPeriod;
  view: StatsView;
  requestedDateKey: string | null;
}

export interface StatsPeriodRange {
  period: StatsPeriod;
  startKey: string | null;
  endKey: string | null;
  summaryStartKey: string | null;
  summaryEndKey: string | null;
  chartStartKey: string | null;
  chartEndKey: string | null;
  comparisonStartKey: string | null;
  comparisonEndKey: string | null;
  isCurrent: boolean;
  previousDateKey: string | null;
  nextDateKey: string | null;
  headerLabel: string;
  rangeLabel: string;
}

type SearchParamsLike = Record<string, string | string[] | undefined>;

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function isDateKey(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T12:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function daysBetween(startKey: string, endKey: string): number {
  return eachDayKey(startKey, endKey).length - 1;
}

function minKey(a: string, b: string): string {
  return a < b ? a : b;
}

export function parseStatsParams(
  params: SearchParamsLike,
  fallbackPeriod: StatsPeriod = DEFAULT_STATS_PERIOD,
  fallbackView: StatsView = DEFAULT_STATS_VIEW,
): StatsParams {
  const rawPeriod = firstParam(params.period);
  const rawRange = firstParam(params.range);
  const rawView = firstParam(params.view);
  const rawDate = firstParam(params.date);

  const periodResult = statsPeriodSchema.safeParse(rawPeriod);
  const legacyRange = rangePresetSchema.safeParse(rawRange);
  const viewResult = statsViewSchema.safeParse(rawView);

  const period = periodResult.success
    ? periodResult.data
    : legacyRange.success
      ? LEGACY_RANGE_TO_PERIOD[legacyRange.data as RangePreset]
      : fallbackPeriod;
  const view = viewResult.success ? viewResult.data : fallbackView;

  return {
    period,
    view,
    requestedDateKey: isDateKey(rawDate) ? rawDate : null,
  };
}

export function resolveStatsPeriod(
  period: StatsPeriod,
  requestedDateKey: string | null,
  today: string,
  weekStartsOn: 0 | 1 = 1,
): StatsPeriodRange {
  if (period === "all") {
    return {
      period,
      startKey: null,
      endKey: null,
      summaryStartKey: null,
      summaryEndKey: null,
      chartStartKey: null,
      chartEndKey: null,
      comparisonStartKey: null,
      comparisonEndKey: null,
      isCurrent: true,
      previousDateKey: null,
      nextDateKey: null,
      headerLabel: "All time",
      rangeLabel: "Every focus session",
    };
  }

  if (period === "day") {
    const date = requestedDateKey && requestedDateKey <= today ? requestedDateKey : today;
    const isCurrent = date === today;
    const previousDateKey = addDaysToKey(date, -1);
    const nextDateKey = date < today ? addDaysToKey(date, 1) : null;
    return {
      period,
      startKey: date,
      endKey: date,
      summaryStartKey: date,
      summaryEndKey: date,
      chartStartKey: date,
      chartEndKey: date,
      comparisonStartKey: previousDateKey,
      comparisonEndKey: previousDateKey,
      isCurrent,
      previousDateKey,
      nextDateKey,
      headerLabel: isCurrent ? "Today" : formatDateKeyLong(date),
      rangeLabel: formatMonthDay(date),
    };
  }

  if (period === "week") {
    const currentStart = startOfWeekKey(today, weekStartsOn);
    const requestedStart = startOfWeekKey(requestedDateKey ?? today, weekStartsOn);
    const start = minKey(requestedStart, currentStart);
    const end = addDaysToKey(start, 6);
    const isCurrent = start === currentStart;
    const summaryEnd = isCurrent ? minKey(today, end) : end;
    const offset = daysBetween(start, summaryEnd);
    const previousStart = addDaysToKey(start, -7);
    const previousEnd = addDaysToKey(previousStart, offset);
    const nextStart = addDaysToKey(start, 7);
    const nextDateKey = nextStart <= currentStart ? nextStart : null;

    return {
      period,
      startKey: start,
      endKey: end,
      summaryStartKey: start,
      summaryEndKey: summaryEnd,
      chartStartKey: start,
      chartEndKey: end,
      comparisonStartKey: previousStart,
      comparisonEndKey: previousEnd,
      isCurrent,
      previousDateKey: previousStart,
      nextDateKey,
      headerLabel: isCurrent ? "This week" : `Week of ${formatMonthDay(start)}`,
      rangeLabel: `${formatMonthDay(start)} – ${formatMonthDay(summaryEnd)}`,
    };
  }

  const currentStart = startOfMonthKey(today);
  const requestedStart = startOfMonthKey(requestedDateKey ?? today);
  const start = minKey(requestedStart, currentStart);
  const end = endOfMonthKey(start);
  const isCurrent = start === currentStart;
  const summaryEnd = isCurrent ? minKey(today, end) : end;
  const offset = daysBetween(start, summaryEnd);
  const previousStart = startOfMonthKey(addMonthsToKey(start, -1));
  const previousEnd = minKey(addDaysToKey(previousStart, offset), endOfMonthKey(previousStart));
  const nextStart = addMonthsToKey(start, 1);
  const nextDateKey = nextStart <= currentStart ? nextStart : null;

  return {
    period,
    startKey: start,
    endKey: end,
    summaryStartKey: start,
    summaryEndKey: summaryEnd,
    chartStartKey: start,
    chartEndKey: end,
    comparisonStartKey: previousStart,
    comparisonEndKey: previousEnd,
    isCurrent,
    previousDateKey: previousStart,
    nextDateKey,
    headerLabel: isCurrent ? "This month" : formatMonthKey(start.slice(0, 7)),
    rangeLabel: `${formatMonthDay(start)} – ${formatMonthDay(summaryEnd)}`,
  };
}

export function sessionsInRange(
  sessions: FocusSession[],
  startKey: string | null,
  endKey: string | null,
  timeZone: string,
): FocusSession[] {
  if (!startKey || !endKey) {
    return sessions;
  }
  return sessions.filter((session) => {
    const key = toDateKey(new Date(session.startedAt), timeZone);
    return key >= startKey && key <= endKey;
  });
}

export function statsHref({
  period = DEFAULT_STATS_PERIOD,
  view = DEFAULT_STATS_VIEW,
  dateKey = null,
}: {
  period?: StatsPeriod;
  view?: StatsView;
  dateKey?: string | null;
}): string {
  const params = new URLSearchParams();
  if (view !== DEFAULT_STATS_VIEW) {
    params.set("view", view);
  }
  if (period !== DEFAULT_STATS_PERIOD) {
    params.set("period", period);
  }
  if (dateKey && period !== "all") {
    params.set("date", dateKey);
  }
  const query = params.toString();
  return query ? `/stats?${query}` : "/stats";
}

export function statsPeriodHref(period: StatsPeriod, view: StatsView): string {
  return statsHref({ period, view });
}

export function statsViewHref(view: StatsView, range: StatsPeriodRange): string {
  return statsHref({
    period: range.period,
    view,
    dateKey: range.isCurrent ? null : range.startKey,
  });
}

export function statsDateHref(
  range: StatsPeriodRange,
  dateKey: string | null,
  view: StatsView = "overview",
): string {
  return statsHref({
    period: range.period,
    view,
    dateKey,
  });
}
