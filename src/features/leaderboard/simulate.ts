import type { BotDayStat, BotPersonality } from "@/lib/domain";
import { addDaysToKey, dateKeyToNoonUtc, startOfWeekKey, weekdayIndexForKey } from "@/lib/dates";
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
  squadSlug?: string | null;
  examDate?: string | null;
  personality: BotPersonality;
}

export function daysBetweenKeys(fromKey: string, toKey: string): number {
  return Math.round(
    (dateKeyToNoonUtc(toKey).getTime() - dateKeyToNoonUtc(fromKey).getTime()) / 86_400_000,
  );
}

/** Exam proximity: ramp-up in the final two weeks, dip for a few days after. */
function examFactor(bot: SimulatableBot, dateKey: string): { factor: number; surge: boolean } {
  if (!bot.examDate) return { factor: 1, surge: false };
  const daysToExam = daysBetweenKeys(dateKey, bot.examDate);
  if (daysToExam >= 0 && daysToExam <= 14) {
    return { factor: 1 + ((14 - daysToExam) / 14) * 0.3, surge: daysToExam <= 7 };
  }
  if (daysToExam < 0 && daysToExam >= -5) {
    return { factor: 0.78, surge: false };
  }
  return { factor: 1, surge: false };
}

/** Per-bot weekday rhythm: stable seeded multiplier per weekday (0=Sun). */
function weekdayRhythm(bot: SimulatableBot, weekday: number): number {
  const spread = clamp(bot.personality.sigma * 0.45, 0.06, 0.22);
  const roll = seededStream(bot.slug, `weekday-${weekday}`, "rhythm")();
  return 1 + (roll - 0.5) * 2 * spread;
}

/** Monthly seasonality: seeded per bot+month, plus universal Dec dip / Sep ramp. */
function seasonFactor(bot: SimulatableBot, dateKey: string): number {
  const year = dateKey.slice(0, 4);
  const month = Number(dateKey.slice(5, 7));
  const seeded = clamp(
    1 + gaussian(seededStream(bot.slug, `${year}-${month}`, "season")) * 0.12,
    0.82,
    1.18,
  );
  const universal = month === 12 ? 0.92 : month === 9 ? 1.06 : 1;
  return clamp(seeded * universal, 0.75, 1.25);
}

const ARCHETYPE_COMPETITIVENESS: Record<BotPersonality["archetype"], number> = {
  grinder: 0.8,
  strong: 0.65,
  solid: 0.45,
  casual: 0.3,
  light: 0.2,
  erratic: 0.55,
};

export interface BasePlanOptions {
  targetScale?: number;
}

/**
 * One bot's day from persona + weekday rhythm + seasonality only (no
 * adaptation). Pure function of (bot, dateKey, options).
 */
export function generateBasePlan(
  bot: SimulatableBot,
  dateKey: string,
  options: BasePlanOptions = {},
): DayPlan {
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

  const exam = examFactor(bot, dateKey);
  if (exam.surge && mood === "normal") {
    mood = "surge";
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
  const rhythmFactor = weekdayRhythm(bot, weekday);
  const seasonalFactor = seasonFactor(bot, dateKey);
  const scale = options.targetScale ?? 1;

  // Mean-preserved log-normal daily noise around the persona's average.
  const noise = Math.exp(gaussian(rngDay) * p.sigma - (p.sigma * p.sigma) / 2);
  let targetMinutes: number;
  if (isCram) {
    mood = "cram";
    targetMinutes = p.baseMeanMinutes * (1.8 + rngDay() * 1.6) * scale;
  } else {
    targetMinutes =
      p.baseMeanMinutes *
      weekFactor *
      weekendFactor *
      rhythmFactor *
      seasonalFactor *
      exam.factor *
      noise *
      scale;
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

/**
 * Shared context for adaptive planning: a plan cache plus tier peers, so
 * yesterday's outcomes (own and rivals') can steer today's target. Still a
 * pure function of (roster, date) — just with bounded lookback (depth ≤ 2).
 */
export interface PlanContext {
  history: Map<string, DayPlan>;
  peersBySlug: Map<string, SimulatableBot[]>;
}

export function buildPlanContext(bots: SimulatableBot[]): PlanContext {
  const peersBySlug = new Map<string, SimulatableBot[]>();
  for (const bot of bots) {
    const key = bot.squadSlug ?? "";
    const list = peersBySlug.get(key) ?? [];
    list.push(bot);
    peersBySlug.set(key, list);
  }
  return { history: new Map(), peersBySlug };
}

function planInner(
  bot: SimulatableBot,
  dateKey: string,
  ctx: PlanContext | undefined,
  depth: number,
): DayPlan {
  const cacheKey = `${bot.slug}|${dateKey}`;
  if (ctx?.history.has(cacheKey)) {
    return ctx.history.get(cacheKey)!;
  }
  const cache = (plan: DayPlan): DayPlan => {
    ctx?.history.set(cacheKey, plan);
    return plan;
  };

  if (!ctx || depth <= 0) {
    return cache(generateBasePlan(bot, dateKey));
  }

  const yesterdayKey = addDaysToKey(dateKey, -1);
  const yesterday = planInner(bot, yesterdayKey, ctx, depth - 1);

  // Fatigue: two strong days in a row earns a real chance of a rest day.
  const dayBefore = planInner(bot, addDaysToKey(dateKey, -2), ctx, depth - 1);
  const hitTarget = (plan: DayPlan) =>
    plan.targetSeconds > 0 && plan.totalSeconds >= plan.targetSeconds;
  let restBoost = 0;
  if (hitTarget(yesterday) && hitTarget(dayBefore)) {
    restBoost = 0.3;
  }
  if (restBoost > 0 && seededStream(bot.slug, dateKey, "fatigue")() < restBoost) {
    return cache({
      dateKey,
      mood: "rest",
      targetSeconds: 0,
      totalSeconds: 0,
      sessionCount: 0,
      blocks: [],
    });
  }

  // Adaptive scale from yesterday's outcome.
  let scale = 1;
  if (yesterday.blocks.length === 0) {
    scale += 0.1; // rebound after a rest day
  } else if (yesterday.targetSeconds > 0) {
    const ratio = yesterday.totalSeconds / yesterday.targetSeconds;
    if (ratio >= 1) scale += 0.05;
    else if (ratio < 0.6) scale -= 0.12;
  }

  // Tier rivalry: a close rival ahead yesterday invites a push today.
  const peers = ctx.peersBySlug.get(bot.squadSlug ?? "") ?? [];
  const competitiveness = ARCHETYPE_COMPETITIVENESS[bot.personality.archetype];
  let nearestAheadGap: number | null = null;
  for (const peer of peers) {
    if (peer.slug === bot.slug) continue;
    const peerPlan = planInner(peer, yesterdayKey, ctx, depth - 1);
    const gap = peerPlan.totalSeconds - yesterday.totalSeconds;
    if (gap > 0 && (nearestAheadGap === null || gap < nearestAheadGap)) {
      nearestAheadGap = gap;
    }
  }
  if (nearestAheadGap !== null && nearestAheadGap <= 1800) {
    scale += competitiveness * 0.12;
  } else if (nearestAheadGap !== null && nearestAheadGap > 4 * 3600 && competitiveness < 0.4) {
    scale -= 0.05; // demoralized when lapped
  }

  scale = clamp(scale, 0.7, 1.2);
  return cache(generateBasePlan(bot, dateKey, { targetScale: scale }));
}

/**
 * Generate one bot's full day plan for a YYYY-MM-DD key (local date). With a
 * PlanContext, today's target adapts to yesterday's outcome, fatigue, and
 * tier rivalry (bounded lookback); without one it is the plain base plan.
 */
export function generateDayPlan(bot: SimulatableBot, dateKey: string, ctx?: PlanContext): DayPlan {
  return planInner(bot, dateKey, ctx, ctx ? 2 : 0);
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
  const planCtx = buildPlanContext(bots);
  let dateKey = fromKey;
  let guard = 0;
  while (dateKey <= toKey && guard < 400) {
    guard += 1;
    for (const bot of bots) {
      const botId = bot.id ?? bot.slug;
      if (existingKeys.has(`${botId}|${dateKey}`)) {
        continue;
      }
      const plan = generateDayPlan(bot, dateKey, planCtx);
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
