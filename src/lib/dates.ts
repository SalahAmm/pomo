import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  endOfMonth,
  format,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

const dateKeyFormatters = new Map<string, Intl.DateTimeFormat>();

function dateKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dateKeyFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    dateKeyFormatters.set(timeZone, formatter);
  }
  return formatter;
}

export function toDateKey(date: Date, timeZone: string): string {
  // Cached formatter: this runs per session in every aggregation pass.
  // Read parts explicitly so the key is order-proof across ICU versions.
  const parts = dateKeyFormatter(timeZone).formatToParts(date);
  let year = "";
  let month = "";
  let day = "";
  for (const part of parts) {
    if (part.type === "year") year = part.value;
    else if (part.type === "month") month = part.value;
    else if (part.type === "day") day = part.value;
  }
  return `${year.padStart(4, "0")}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

export function todayKey(timeZone: string, now: Date = new Date()): string {
  return toDateKey(now, timeZone);
}

const hourFormatters = new Map<string, Intl.DateTimeFormat>();

/** Hour of day (0–23) in a zone, via a cached formatter (hot in rhythm stats). */
export function hourInTimeZone(date: Date, timeZone: string): number {
  let formatter = hourFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      hourCycle: "h23",
    });
    hourFormatters.set(timeZone, formatter);
  }
  return Number(formatter.format(date));
}

export function dateKeyToNoonUtc(key: string): Date {
  return new Date(`${key}T12:00:00.000Z`);
}

export function addDaysToKey(key: string, days: number): string {
  return format(addDays(dateKeyToNoonUtc(key), days), "yyyy-MM-dd");
}

export function addMonthsToKey(key: string, months: number): string {
  return format(addMonths(dateKeyToNoonUtc(key), months), "yyyy-MM-dd");
}

export function startOfWeekKey(key: string, weekStartsOn: 0 | 1 = 1): string {
  return format(startOfWeek(dateKeyToNoonUtc(key), { weekStartsOn }), "yyyy-MM-dd");
}

export function startOfMonthKey(key: string): string {
  return format(startOfMonth(dateKeyToNoonUtc(key)), "yyyy-MM-dd");
}

export function endOfMonthKey(key: string): string {
  return format(endOfMonth(dateKeyToNoonUtc(key)), "yyyy-MM-dd");
}

export function startOfDayInZone(key: string, timeZone: string): Date {
  return fromZonedTime(`${key}T00:00:00`, timeZone);
}

export function endOfDayInZone(key: string, timeZone: string): Date {
  return new Date(startOfDayInZone(addDaysToKey(key, 1), timeZone).getTime() - 1);
}

export function eachDayKey(startKey: string, endKey: string): string[] {
  const total = Math.max(
    0,
    differenceInCalendarDays(dateKeyToNoonUtc(endKey), dateKeyToNoonUtc(startKey)),
  );
  const days: string[] = [];
  for (let index = 0; index <= total; index += 1) {
    days.push(addDaysToKey(startKey, index));
  }
  return days;
}

export function isBeforeKey(a: string, b: string): boolean {
  return a < b;
}

export function isAfterKey(a: string, b: string): boolean {
  return a > b;
}

export function formatLongDate(date: Date, timeZone: string): string {
  return formatInTimeZone(date, timeZone, "EEEE, d MMMM");
}

export function formatShortDate(date: Date, timeZone: string): string {
  return formatInTimeZone(date, timeZone, "EEE, d MMM");
}

export function formatTime(date: Date, timeZone: string): string {
  return formatInTimeZone(date, timeZone, "HH:mm");
}

export function formatMonthDay(key: string): string {
  return format(dateKeyToNoonUtc(key), "MMM d");
}

export function formatMonthKey(key: string): string {
  return format(dateKeyToNoonUtc(`${key}-01`), "MMMM yyyy");
}

export function weekdayIndexForKey(key: string): number {
  return dateKeyToNoonUtc(key).getUTCDay();
}

export function formatWeekday(key: string): string {
  return format(dateKeyToNoonUtc(key), "EEE");
}

export function formatDayNumber(key: string): string {
  return format(dateKeyToNoonUtc(key), "d");
}

export function formatDueDate(
  dueDate: string | null,
  today: string,
  dueTime: string | null = null,
): { label: string; tone: "neutral" | "today" | "overdue" | "future" } {
  if (!dueDate) {
    return { label: "No date", tone: "neutral" };
  }
  const time = dueTime ? ` · ${dueTime}` : "";
  if (dueDate === today) {
    return { label: `Today${time}`, tone: "today" };
  }
  if (dueDate < today) {
    return { label: `Overdue · ${formatMonthDay(dueDate)}${time}`, tone: "overdue" };
  }
  if (dueDate === addDaysToKey(today, 1)) {
    return { label: `Tomorrow${time}`, tone: "future" };
  }
  return { label: `${formatMonthDay(dueDate)}${time}`, tone: "future" };
}

export function formatDateKeyLong(key: string): string {
  return format(dateKeyToNoonUtc(key), "EEEE, d MMMM");
}

export function localTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function timeZoneLabel(timeZone: string): string {
  const now = new Date();
  const zoned = toZonedTime(now, timeZone);
  const offsetMinutes = -zoned.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? "+" : "-";
  const hours = Math.floor(Math.abs(offsetMinutes) / 60);
  const minutes = Math.abs(offsetMinutes) % 60;
  return `UTC${sign}${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}
