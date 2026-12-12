import type { BotDayStat, BotPersonality } from "@/lib/domain";
import { addDaysToKey, startOfWeekKey, weekdayIndexForKey } from "@/lib/dates";
import type { DayPlan, StudyBlock } from "./types";

/**
 * Pure, deterministic day simulation. The same bot + dateKey always produces
 * the same plan, on any machine, without touching the database — the stored
 * bot_day_stats rows are just a materialisation of these plans so profiles
 * have history to summarise. Live progress is elapsedSecondsAt(plan, now).
 */

export const MAX_BOT_DAY_MINUTES = 720;
export const MAX_BOT_DAY_SECONDS = MAX_BOT_DAY_MINUTES * 60;

type Rng = () => number;

function hashSeed(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function streamRng(slug: string, dateKey: string, stream: string): Rng {
  return mulberry32(hashSeed(`${slug}|${dateKey}|${stream}`));
}

/** Shared seeded stream for other pure planners (chat director, templates). */
export function seededStream(slug: string, dateKey: string, stream: string): Rng {
  return streamRng(slug, dateKey, stream);
}

export function hashString(text: string): number {
  return hashSeed(text);
}

/** Standard normal sample via Box–Muller from a seeded stream. */
function gaussian(rng: Rng): number {
  const u1 = Math.max(rng(), Number.EPSILON);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

function randRange(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min);
}

function round5(value: number): number {
  return Math.round(value / 5) * 5;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export interface SimulatableBot {
  id?: string;
  slug: string;
  personality: BotPersonality;
}

/** Generate one bot's full day plan for a YYYY-MM-DD key (local date). */
export function generateDayPlan(bot: SimulatableBot, dateKey: string): DayPlan {
  const p = bot.personality;
  const rngDay = streamRng(bot.slug, dateKey, "day");
  const rngWeek = streamRng(bot.slug, startOfWeekKey(dateKey, 1), "week");
  const rngSched = streamRng(bot.slug, dateKey, "schedule");

  // Week-level mood: slumps and exam surges span several days.
  let mood: DayPlan["mood"] = "normal";
  let weekFactor = 1;
  const weekRoll = rngWeek();
  if (weekRoll < p.surgeWeekChance) {
    mood = "surge";
    weekFactor = 1.2 + rngWeek() * 0.3;
  } else if (weekRoll < p.surgeWeekChance + p.slumpWeekChance) {
    mood = "slump";
    weekFactor = 0.45 + rngWeek() * 0.3;
  }

  // Erratic bots have deadline days that override the week's mood.
  const isCram = p.cramChance > 0 && rngDay() < p.cramChance;

  const restRoll = streamRng(bot.slug, dateKey, "rest")();
  if (!isCram && restRoll < p.restChance) {
    return {
      dateKey,
      mood: "rest",
      targetSeconds: 0,
      totalSeconds: 0,
      sessionCount: 0,
      blocks: [],
    };
  }

  const weekday = weekdayIndexForKey(dateKey);
  const isWeekend = weekday === 0 || weekday === 6;
  const weekendFactor = isWeekend ? p.weekendFactor : 1;

  // Mean-preserved log-normal daily noise around the persona's average.
  const noise = Math.exp(gaussian(rngDay) * p.sigma - (p.sigma * p.sigma) / 2);
  let targetMinutes: number;
  if (isCram) {
    mood = "cram";
    targetMinutes = p.baseMeanMinutes * (1.8 + rngDay() * 1.6);
  } else {
    targetMinutes = p.baseMeanMinutes * weekFactor * weekendFactor * noise;
  }
  targetMinutes = clamp(round5(targetMinutes), 0, MAX_BOT_DAY_MINUTES);

  const blocks = buildBlocks(bot, targetMinutes, rngSched);
  const totalMinutes = blocks.reduce((sum, b) => sum + (b.endMinute - b.startMinute), 0);

  return {
    dateKey,
    mood,
    targetSeconds: targetMinutes * 60,
    totalSeconds: totalMinutes * 60,
    sessionCount: blocks.length,
    blocks,
  };
}

function buildBlocks(bot: SimulatableBot, targetMinutes: number, rng: Rng): StudyBlock[] {
  const p = bot.personality;
  if (targetMinutes <= 0) {
    return [];
  }
  const wakeMinute = Math.round(p.wakeHour * 60);
  const limitMinute = clamp(Math.round(p.sleepHour * 60), wakeMinute + 30, 1440);
  let current = wakeMinute + round5(randRange(rng, 0, 75));

  const lunchAt = rng() < p.lunchBreakChance ? 12 * 60 : -1;
  const lunchLength = round5(randRange(rng, 45, 75));
  let lunchTaken = false;

  const blocks: StudyBlock[] = [];
  let remaining = targetMinutes;
  let guard = 0;
  while (remaining > 0 && guard < 100) {
    guard += 1;
    if (current >= limitMinute - 10) {
      break;
    }
    let nextBlock = round5(randRange(rng, p.blockMinutes[0], p.blockMinutes[1]));
    nextBlock = clamp(nextBlock, 15, 180);

    if (
      lunchAt >= 0 &&
      !lunchTaken &&
      current < lunchAt &&
      current + Math.min(nextBlock, remaining) > lunchAt &&
      lunchAt + lunchLength < limitMinute - 30
    ) {
      current = lunchAt + lunchLength;
      lunchTaken = true;
      continue;
    }

    const available = limitMinute - current;
    if (available < 15) {
      break;
    }
    let length = Math.min(nextBlock, remaining);
    if (length > available) {
      length = Math.floor(available / 5) * 5;
    }
    if (length < 10) {
      break;
    }
    blocks.push({ startMinute: current, endMinute: current + length });
    remaining -= length;
    current += length;
    if (remaining <= 0) {
      break;
    }
    // Longer pause after every fourth block, short break otherwise.
    const isLongPause = blocks.length % 4 === 0;
    const breakLength = isLongPause
      ? round5(randRange(rng, 20, 30))
      : round5(randRange(rng, p.breakMinutes[0], p.breakMinutes[1]));
    current += breakLength;
  }
  return blocks;
}

/** Focused seconds accumulated by `minuteOfDay` (local minutes after midnight, fractional ok). */
export function elapsedSecondsAt(plan: DayPlan, minuteOfDay: number): number {
  let seconds = 0;
  for (const block of plan.blocks) {
    if (minuteOfDay <= block.startMinute) {
      break;
    }
    const reached = Math.min(block.endMinute, minuteOfDay);
    seconds += Math.max(0, reached - block.startMinute) * 60;
  }
  return Math.round(seconds);
}

export type BotStatus =
  | { kind: "rest-day" }
  | { kind: "before"; nextStartMinute: number }
  | { kind: "focusing"; endsAtMinute: number }
  | { kind: "break"; nextStartMinute: number }
  | { kind: "done" };

export function statusAt(plan: DayPlan, minuteOfDay: number): BotStatus {
  if (plan.blocks.length === 0) {
    return { kind: "rest-day" };
  }
  const first = plan.blocks[0];
  if (first && minuteOfDay < first.startMinute) {
    return { kind: "before", nextStartMinute: first.startMinute };
  }
  for (const block of plan.blocks) {
    if (minuteOfDay >= block.startMinute && minuteOfDay < block.endMinute) {
      return { kind: "focusing", endsAtMinute: block.endMinute };
    }
    if (minuteOfDay < block.startMinute) {
      return { kind: "break", nextStartMinute: block.startMinute };
    }
  }
  return { kind: "done" };
}

export function formatMinuteOfDay(minute: number): string {
  const safe = Math.max(0, Math.min(1440, Math.round(minute)));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

const minuteFormatters = new Map<string, Intl.DateTimeFormat>();

/** Fractional minutes after midnight for an instant in a time zone (for live progress). */
export function liveMinutesInZone(date: Date, timeZone: string): number {
  let formatter = minuteFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
      hourCycle: "h23",
    });
    minuteFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(date);
  let hour = 0;
  let minute = 0;
  let second = 0;
  for (const part of parts) {
    if (part.type === "hour") hour = Number(part.value) % 24;
    else if (part.type === "minute") minute = Number(part.value);
    else if (part.type === "second") second = Number(part.value);
  }
  return hour * 60 + minute + second / 60;
}

/**
 * Rows needed to materialise history: every (bot, date) in [fromKey, toKey]
 * that is not already stored. Plans are deterministic, so a missing row is
 * always generated identically whenever it is filled.
 */
export function buildMissingDayStats(
  bots: SimulatableBot[],
  fromKey: string,
  toKey: string,
  existingKeys: ReadonlySet<string>,
): BotDayStat[] {
  const rows: BotDayStat[] = [];
  let dateKey = fromKey;
  let guard = 0;
  while (dateKey <= toKey && guard < 400) {
    guard += 1;
    for (const bot of bots) {
      const botId = bot.id ?? bot.slug;
      if (existingKeys.has(`${botId}|${dateKey}`)) {
        continue;
      }
      const plan = generateDayPlan(bot, dateKey);
      rows.push({
        botId,
        dateKey,
        totalSeconds: plan.totalSeconds,
        sessionCount: plan.sessionCount,
        targetSeconds: plan.targetSeconds,
        mood: plan.mood,
      });
    }
    dateKey = addDaysToKey(dateKey, 1);
  }
  return rows;
}
