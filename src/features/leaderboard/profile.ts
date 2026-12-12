import type { BotDayStat, BotPersonality } from "@/lib/domain";
import { addDaysToKey, eachDayKey, startOfWeekKey, weekdayIndexForKey } from "@/lib/dates";
import type { BotHistoryDay, BotProfileSummary } from "./types";

/**
 * Pure aggregation behind each bot's mini-account. Completed days come from
 * stored bot_day_stats; today is layered in as live-to-now by the caller so a
 * profile never reveals a bot's not-yet-reached final total.
 */

export function countedThresholdSeconds(personality: BotPersonality): number {
  // A "counted" day: at least half their usual day, and never below 30 minutes.
  return Math.max(1800, Math.round(personality.baseMeanMinutes * 0.5) * 60);
}

interface SummarizeInput {
  days: BotDayStat[];
  todayKey: string;
  todayLiveSeconds: number;
  personality: BotPersonality;
  /** `${dateKey}|${botId}` → rank that day, for completed days. */
  ranksByDate?: ReadonlyMap<string, number>;
  botId: string;
}

export function summarizeBot(input: SummarizeInput): BotProfileSummary {
  const { todayKey, todayLiveSeconds, personality, botId } = input;
  const threshold = countedThresholdSeconds(personality);
  const ranks = input.ranksByDate;

  const byKey = new Map<string, BotDayStat>();
  for (const day of input.days) {
    if (day.dateKey < todayKey) {
      byKey.set(day.dateKey, day);
    }
  }
  const completed = [...byKey.values()].sort((a, b) => a.dateKey.localeCompare(b.dateKey));

  const averageOfLast = (count: number): number => {
    const slice = completed.slice(-count);
    if (slice.length === 0) {
      return 0;
    }
    return Math.round(slice.reduce((sum, d) => sum + d.totalSeconds, 0) / slice.length);
  };

  let bestDaySeconds = 0;
  let bestDayKey: string | null = null;
  for (const day of completed) {
    if (day.totalSeconds > bestDaySeconds) {
      bestDaySeconds = day.totalSeconds;
      bestDayKey = day.dateKey;
    }
  }

  const total90Seconds = completed.slice(-90).reduce((sum, d) => sum + d.totalSeconds, 0);
  const last30 = completed.slice(-30);
  const counted30 = last30.filter((d) => d.totalSeconds >= threshold).length;

  // Streak over completed days, extended by today if today already counts.
  let streakDays = 0;
  for (let i = completed.length - 1; i >= 0; i -= 1) {
    const day = completed[i];
    if (day && day.totalSeconds >= threshold) {
      streakDays += 1;
    } else {
      break;
    }
  }
  if (todayLiveSeconds >= threshold) {
    streakDays += 1;
  }

  const toHistoryDay = (dateKey: string): BotHistoryDay => {
    if (dateKey === todayKey) {
      return {
        dateKey,
        totalSeconds: todayLiveSeconds,
        sessionCount: 0,
        mood: byKey.get(dateKey)?.mood ?? "normal",
        rank: null,
      };
    }
    const row = byKey.get(dateKey);
    return {
      dateKey,
      totalSeconds: row?.totalSeconds ?? 0,
      sessionCount: row?.sessionCount ?? 0,
      mood: row?.mood ?? "normal",
      rank: ranks?.get(`${dateKey}|${botId}`) ?? null,
    };
  };

  const last14Keys = eachDayKey(addDaysToKey(todayKey, -13), todayKey);
  const recent = completed
    .slice(-7)
    .reverse()
    .map((d) => toHistoryDay(d.dateKey));

  return {
    goalsTop: [],
    insights: buildInsights(completed, streakDays),
    daysRecorded: completed.length,
    weekSeconds:
      completed
        .filter((d) => d.dateKey >= startOfWeekKey(todayKey, 1))
        .reduce((sum, d) => sum + d.totalSeconds, 0) + todayLiveSeconds,
    todayLiveSeconds,
    avg7Seconds: averageOfLast(7),
    avg30Seconds: averageOfLast(30),
    avg90Seconds: averageOfLast(90),
    bestDaySeconds,
    bestDayKey,
    total90Seconds,
    streakDays,
    countedThresholdSeconds: threshold,
    consistencyRate: last30.length === 0 ? 0 : counted30 / last30.length,
    last14: last14Keys.map(toHistoryDay),
    recent,
  };
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

/**
 * Human-readable reads on recorded form: best weekday and current momentum.
 * Pure functions of the stored day rows — no extra generation involved.
 */
function buildInsights(completed: BotDayStat[], streakDays: number): string[] {
  const insights: string[] = [];
  if (completed.length === 0) return insights;

  const overallAvg = completed.reduce((sum, d) => sum + d.totalSeconds, 0) / completed.length;

  if (completed.length >= 5) {
    const byWeekday = new Map<number, { sum: number; count: number }>();
    for (const day of completed) {
      const weekday = weekdayIndexForKey(day.dateKey);
      const agg = byWeekday.get(weekday) ?? { sum: 0, count: 0 };
      agg.sum += day.totalSeconds;
      agg.count += 1;
      byWeekday.set(weekday, agg);
    }
    let bestWeekday: number | null = null;
    let bestAvg = 0;
    for (const weekday of [1, 2, 3, 4, 5, 6, 0]) {
      const agg = byWeekday.get(weekday);
      if (!agg) continue;
      const avg = agg.sum / agg.count;
      if (avg > bestAvg) {
        bestAvg = avg;
        bestWeekday = weekday;
      }
    }
    if (bestWeekday !== null && bestAvg > overallAvg * 1.15) {
      insights.push(`Best on ${WEEKDAY_NAMES[bestWeekday]}s`);
    }
  }

  if (completed.length >= 3 && overallAvg > 0) {
    const last3 = completed.slice(-3);
    const last3Avg = last3.reduce((sum, d) => sum + d.totalSeconds, 0) / last3.length;
    if (last3Avg > overallAvg * 1.2) {
      insights.push("In hot form this week");
    } else if (last3Avg < overallAvg * 0.7) {
      insights.push("In a slump at the moment");
    }
  }

  if (insights.length === 0 && streakDays >= 3) {
    insights.push(`${streakDays}-day streak going`);
  }

  return insights;
}
