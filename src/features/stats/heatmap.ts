import {
  addDaysToKey,
  addMonthsToKey,
  eachDayKey,
  endOfMonthKey,
  startOfMonthKey,
  startOfWeekKey,
  weekdayIndexForKey,
} from "@/lib/dates";

/**
 * Pure calendar math for the focus heatmap (Day / Week / Month modes).
 * All keys are local date keys (YYYY-MM-DD); buckets are relative to the
 * daily goal so intensity means the same thing in every palette.
 */

export type FocusBucket = 0 | 1 | 2 | 3 | 4;

/** Bucket 0 = nothing, then <50% / <100% / <150% / ≥150% of the goal. */
export function bucketForRatio(seconds: number, goalSeconds: number): FocusBucket {
  if (seconds <= 0) return 0;
  if (goalSeconds <= 0) {
    return seconds < 3600 ? 1 : seconds < 7200 ? 2 : seconds < 14400 ? 3 : 4;
  }
  const ratio = seconds / goalSeconds;
  if (ratio < 0.5) return 1;
  if (ratio < 1) return 2;
  if (ratio < 1.5) return 3;
  return 4;
}

export function bucketForDay(seconds: number, dailyGoalMinutes: number): FocusBucket {
  return bucketForRatio(seconds, dailyGoalMinutes * 60);
}

export interface CalendarDayCell {
  key: string;
  dayOfMonth: number;
  inMonth: boolean;
  seconds: number;
  bucket: FocusBucket;
  isToday: boolean;
  isFuture: boolean;
}

/** Weeks (rows of 7) covering a month, padded with adjacent-month days. */
export function buildMonthGrid(
  monthKey: string,
  weekStartsOn: 0 | 1,
  today: string,
  byKey: ReadonlyMap<string, number>,
  dailyGoalMinutes: number,
): CalendarDayCell[][] {
  const monthStart = startOfMonthKey(monthKey.length === 7 ? `${monthKey}-01` : monthKey);
  const monthEnd = endOfMonthKey(monthStart);
  const leadOffset = (weekdayIndexForKey(monthStart) - weekStartsOn + 7) % 7;
  const gridStart = addDaysToKey(monthStart, -leadOffset);
  const lastWeekday = weekdayIndexForKey(monthEnd);
  const trailOffset = (weekStartsOn + 6 - lastWeekday + 7) % 7;
  const gridEnd = addDaysToKey(monthEnd, trailOffset);

  const keys = eachDayKey(gridStart, gridEnd);
  const weeks: CalendarDayCell[][] = [];
  for (let i = 0; i < keys.length; i += 7) {
    const week = keys.slice(i, i + 7).map((key) => {
      const seconds = byKey.get(key) ?? 0;
      return {
        key,
        dayOfMonth: Number(key.slice(8, 10)),
        inMonth: key >= monthStart && key <= monthEnd,
        seconds,
        bucket: bucketForDay(seconds, dailyGoalMinutes),
        isToday: key === today,
        isFuture: key > today,
      };
    });
    weeks.push(week);
  }
  return weeks;
}

export interface QuarterWeek {
  startKey: string;
  endKey: string;
  totalSeconds: number;
  bucket: FocusBucket;
  isCurrent: boolean;
}

export function quarterOfKey(dateKey: string): { year: number; quarter: number } {
  const year = Number(dateKey.slice(0, 4));
  const month = Number(dateKey.slice(5, 7));
  return { year, quarter: Math.floor((month - 1) / 3) + 1 };
}

/** The 13 week tiles of a quarter, aligned to the user's week start. */
export function buildQuarterWeeks(
  year: number,
  quarter: number,
  weekStartsOn: 0 | 1,
  today: string,
  byKey: ReadonlyMap<string, number>,
  dailyGoalMinutes: number,
): QuarterWeek[] {
  const firstMonth = (quarter - 1) * 3 + 1;
  const quarterStart = `${year}-${String(firstMonth).padStart(2, "0")}-01`;
  const firstWeekStart = startOfWeekKey(quarterStart, weekStartsOn);
  const currentWeekStart = startOfWeekKey(today, weekStartsOn);
  const goalSeconds = dailyGoalMinutes * 60 * 7;

  return Array.from({ length: 13 }, (_, i) => {
    const startKey = addDaysToKey(firstWeekStart, i * 7);
    const endKey = addDaysToKey(startKey, 6);
    let totalSeconds = 0;
    for (const key of eachDayKey(startKey, endKey)) {
      totalSeconds += byKey.get(key) ?? 0;
    }
    return {
      startKey,
      endKey,
      totalSeconds,
      bucket: bucketForRatio(totalSeconds, goalSeconds),
      isCurrent: startKey === currentWeekStart,
    };
  });
}

export interface YearMonth {
  monthKey: string;
  label: string;
  totalSeconds: number;
  daysInMonth: number;
  bucket: FocusBucket;
  isCurrentMonth: boolean;
  isFutureMonth: boolean;
}

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** The 12 month tiles of a year; the current month prorates its goal. */
export function buildYearMonths(
  year: number,
  today: string,
  byKey: ReadonlyMap<string, number>,
  dailyGoalMinutes: number,
): YearMonth[] {
  const todayYear = Number(today.slice(0, 4));
  const todayMonth = Number(today.slice(5, 7));
  const todayDay = Number(today.slice(8, 10));

  return Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const monthKey = `${year}-${String(month).padStart(2, "0")}-01`;
    const monthEnd = endOfMonthKey(monthKey);
    const daysInMonth = eachDayKey(monthKey, monthEnd).length;
    let totalSeconds = 0;
    for (const key of eachDayKey(monthKey, monthEnd)) {
      totalSeconds += byKey.get(key) ?? 0;
    }
    const isCurrentMonth = year === todayYear && month === todayMonth;
    const isFutureMonth = year > todayYear || (year === todayYear && month > todayMonth);
    const goalDays = isCurrentMonth ? todayDay : daysInMonth;
    return {
      monthKey,
      label: MONTH_SHORT[i]!,
      totalSeconds,
      daysInMonth,
      bucket: bucketForRatio(totalSeconds, dailyGoalMinutes * 60 * goalDays),
      isCurrentMonth,
      isFutureMonth,
    };
  });
}

export function sumRange(
  byKey: ReadonlyMap<string, number>,
  startKey: string,
  endKey: string,
): number {
  let total = 0;
  for (const key of eachDayKey(startKey, endKey)) {
    total += byKey.get(key) ?? 0;
  }
  return total;
}

export function monthTotalSeconds(byKey: ReadonlyMap<string, number>, monthKey: string): number {
  const start = startOfMonthKey(monthKey.length === 7 ? `${monthKey}-01` : monthKey);
  return sumRange(byKey, start, endOfMonthKey(start));
}

export function addMonthsKey(monthKey: string, delta: number): string {
  return addMonthsToKey(monthKey.length === 7 ? `${monthKey}-01` : monthKey, delta);
}
