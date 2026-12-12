import "server-only";

import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  assignBotSquadsAndAvatars,
  ensureBots,
  ensureSquads,
  getMeta,
  getSettings,
  getTimerSnapshot,
  insertBotDayStats,
  listAllFocusSessions,
  listBotDayStats,
  listBots,
  setMeta,
} from "@/db/repositories";
import type { Bot, BotDayStat, Settings, Squad } from "@/lib/domain";
import { addDaysToKey, toDateKey, todayKey } from "@/lib/dates";
import { BOT_ROSTER, SQUAD_DEFINITIONS, tierForLifetimeHours } from "./bots";
import { summarizeBot } from "./profile";
import {
  MAX_BOT_DAY_SECONDS,
  buildMissingDayStats,
  elapsedSecondsAt,
  generateDayPlan,
  liveMinutesInZone,
} from "./simulate";
import type {
  DayPlan,
  GroupResult,
  GroupsResult,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardResult,
  YourTimerLive,
} from "./types";

/** Bot history starts this many days ago (today included) on every install. */
const HISTORY_DAYS = 5;

const rosterBySlug = new Map(BOT_ROSTER.map((bot) => [bot.slug, bot]));

function normalizeBot(bot: Bot): Bot {
  const roster = rosterBySlug.get(bot.slug);
  if (!roster) return bot;
  return {
    ...bot,
    lifetimeHours: roster.lifetimeHours,
    personality: roster.personality,
    squadSlug: roster.squadSlug,
  };
}

interface EnsuredContext {
  db: Awaited<ReturnType<typeof getDb>>;
  settings: Settings;
  bots: Bot[];
  botBySlug: Map<string, Bot>;
  squads: Squad[];
  squadBySlug: Map<string, Squad>;
  byBotDay: Map<string, BotDayStat[]>;
  ranksByDate: Map<string, number>;
  today: string;
  now: Date;
  userLifetimeHours: number;
  homeSquadSlug: string;
  allSessions: Awaited<ReturnType<typeof listAllFocusSessions>>;
}

async function loadContext(): Promise<EnsuredContext | { enabled: false }> {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  if (!settings.leaderboardEnabled) {
    return { enabled: false };
  }

  const allSquads = await ensureSquads(db, SQUAD_DEFINITIONS);
  const squadIdBySlug = new Map(allSquads.map((s) => [s.slug, s.id]));
  // Tier order (highest first); orphan rows from older squad schemes are ignored.
  const squads = SQUAD_DEFINITIONS.map((def) => allSquads.find((s) => s.slug === def.slug)).filter(
    (s): s is Squad => Boolean(s),
  );
  await ensureBots(db, BOT_ROSTER, squadIdBySlug);
  await assignBotSquadsAndAvatars(db, squadIdBySlug);
  const bots = (await listBots(db)).map(normalizeBot);

  const now = new Date();
  const today = todayKey(settings.timeZone, now);
  const fromKey = addDaysToKey(today, -(HISTORY_DAYS - 1));
  const existing = await listBotDayStats(db, { fromKey, toKey: today });
  const existingKeys = new Set(existing.map((row) => `${row.botId}|${row.dateKey}`));
  const missing = buildMissingDayStats(bots, fromKey, today, existingKeys);
  if (missing.length > 0) {
    await insertBotDayStats(db, missing);
  }
  const all = missing.length > 0 ? await listBotDayStats(db, { fromKey, toKey: today }) : existing;

  const byBotDay = new Map<string, BotDayStat[]>();
  for (const row of all) {
    const list = byBotDay.get(row.botId) ?? [];
    list.push(row);
    byBotDay.set(row.botId, list);
  }

  const allSessions = await listAllFocusSessions(db);
  const userLifetimeHours =
    allSessions
      .filter((s) => s.mode === "focus" && s.status === "completed")
      .reduce((sum, s) => sum + s.actualSeconds, 0) / 3600;
  const overrideSlug = await getMeta(db, "homeGroupSlug");
  const overrideSquad = overrideSlug ? squads.find((s) => s.slug === overrideSlug) : undefined;
  const homeSquadSlug =
    overrideSquad && userLifetimeHours >= overrideSquad.requiredHours
      ? overrideSquad.slug
      : tierForLifetimeHours(userLifetimeHours).slug;

  return {
    db,
    settings,
    bots,
    botBySlug: new Map(bots.map((b) => [b.slug, b])),
    squads,
    squadBySlug: new Map(squads.map((s) => [s.slug, s])),
    byBotDay,
    ranksByDate: buildRanksByDate(bots, byBotDay),
    today,
    now,
    userLifetimeHours,
    homeSquadSlug,
    allSessions,
  };
}

function buildRanksByDate(bots: Bot[], byBot: Map<string, BotDayStat[]>): Map<string, number> {
  const totalsByDate = new Map<string, { botId: string; totalSeconds: number }[]>();
  for (const bot of bots) {
    for (const row of byBot.get(bot.id) ?? []) {
      const list = totalsByDate.get(row.dateKey) ?? [];
      list.push({ botId: bot.id, totalSeconds: row.totalSeconds });
      totalsByDate.set(row.dateKey, list);
    }
  }
  const ranks = new Map<string, number>();
  for (const [dateKey, totals] of totalsByDate) {
    const sorted = [...totals].sort((a, b) => b.totalSeconds - a.totalSeconds);
    sorted.forEach((entry, index) => {
      ranks.set(`${dateKey}|${entry.botId}`, index + 1);
    });
  }
  return ranks;
}

function buildEntries(ctx: EnsuredContext, bots: Bot[]): LeaderboardEntry[] {
  const minuteOfDay = liveMinutesInZone(ctx.now, ctx.settings.timeZone);
  return bots.map((bot) => {
    const plan: DayPlan = generateDayPlan(bot, ctx.today);
    const liveSeconds = elapsedSecondsAt(plan, minuteOfDay);
    const summary = summarizeBot({
      days: ctx.byBotDay.get(bot.id) ?? [],
      todayKey: ctx.today,
      todayLiveSeconds: liveSeconds,
      personality: bot.personality,
      ranksByDate: ctx.ranksByDate,
      botId: bot.id,
    });
    return {
      bot,
      plan,
      profile: { ...summary, goalsTop: bot.personality.goals.slice(0, 3) },
    };
  });
}

async function yourTotals(ctx: EnsuredContext) {
  const todaySessions = ctx.allSessions.filter(
    (s) =>
      s.mode === "focus" &&
      s.status === "completed" &&
      toDateKey(new Date(s.startedAt), ctx.settings.timeZone) === ctx.today,
  );
  const yourCompletedSeconds = Math.min(
    MAX_BOT_DAY_SECONDS,
    todaySessions.reduce((sum, s) => sum + s.actualSeconds, 0),
  );
  const timer = await getTimerSnapshot(ctx.db);
  const yourTimer: YourTimerLive = {
    mode: timer.mode,
    status: timer.status,
    accumulatedSeconds: timer.accumulatedSeconds,
    startedAt: timer.startedAt,
    countsToday:
      timer.startedAt !== null &&
      toDateKey(new Date(timer.startedAt), ctx.settings.timeZone) === ctx.today,
  };
  return { yourCompletedSeconds, yourSessionCount: todaySessions.length, yourTimer };
}

export async function getLeaderboardData(): Promise<LeaderboardResult> {
  const ctx = await loadContext();
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const entries = buildEntries(ensured, ensured.bots);
  const totals = await yourTotals(ensured);
  const data: LeaderboardData = {
    enabled: true,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    entries,
    squads: ensured.squads,
    homeSquadSlug: ensured.homeSquadSlug,
    ...totals,
  };
  return data;
}

export async function getGroupData(squadSlug: string): Promise<GroupResult> {
  const ctx = await loadContext();
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const squad = ensured.squadBySlug.get(squadSlug);
  if (!squad) {
    return { notFound: true };
  }
  const members = ensured.bots.filter((b) => b.squadSlug === squad.slug);
  const entries = buildEntries(ensured, members);
  const totals = await yourTotals(ensured);
  return {
    enabled: true,
    squad,
    isHomeSquad: squad.slug === ensured.homeSquadSlug,
    isUnlocked: ensured.userLifetimeHours >= squad.requiredHours,
    userLifetimeHours: ensured.userLifetimeHours,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    entries,
    ...totals,
  };
}

export async function getGroupsData(): Promise<GroupsResult> {
  const ctx = await loadContext();
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const entries = buildEntries(ensured, ensured.bots);
  const totals = await yourTotals(ensured);
  const nextTierDef = [...SQUAD_DEFINITIONS]
    .reverse()
    .find((def) => def.requiredHours > ensured.userLifetimeHours);

  return {
    enabled: true,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    squads: ensured.squads,
    yourLifetimeHours: ensured.userLifetimeHours,
    yourGroupSlug: ensured.homeSquadSlug,
    nextTier: nextTierDef
      ? {
          slug: nextTierDef.slug,
          name: nextTierDef.name,
          requiredHours: nextTierDef.requiredHours,
          hoursToGo: Math.ceil(nextTierDef.requiredHours - ensured.userLifetimeHours),
        }
      : null,
    entries,
    ...totals,
  };
}

export async function joinGroup(squadSlug: string): Promise<void> {
  const ctx = await loadContext();
  if ("enabled" in ctx && ctx.enabled === false) {
    throw new Error("Leaderboard is off.");
  }
  const ensured = ctx as EnsuredContext;
  const squad = ensured.squadBySlug.get(squadSlug);
  if (!squad) {
    throw new Error("Unknown group.");
  }
  if (ensured.userLifetimeHours < squad.requiredHours) {
    throw new Error(
      `${squad.name} requires ${squad.requiredHours}h of lifetime focus. You have ${Math.floor(ensured.userLifetimeHours)}h.`,
    );
  }
  await setMeta(ensured.db, "homeGroupSlug", squad.slug);
}

export interface TodayRace {
  today: string;
  timeZone: string;
  leaders: { name: string; slug: string; color: string; seconds: number }[];
  yourRank: number;
  yourSeconds: number;
  aheadName: string | null;
  gapSeconds: number;
}

/** Compact snapshot for the Today-page race card; null when the board is off. */
export async function getTodayRace(): Promise<TodayRace | null> {
  const data = await getLeaderboardData();
  if (!data.enabled) {
    return null;
  }
  const now = new Date(data.serverNow);
  const minuteOfDay = liveMinutesInZone(now, data.timeZone);
  const yourSeconds = yourLiveSecondsAt(data, now);

  const rows = data.entries
    .map((entry) => ({
      name: entry.bot.name,
      slug: entry.bot.slug,
      color: entry.bot.color,
      seconds: elapsedSecondsAt(entry.plan, minuteOfDay),
    }))
    .sort((a, b) => b.seconds - a.seconds);

  const yourRank = rows.filter((row) => row.seconds > yourSeconds).length + 1;
  const ahead = rows[yourRank - 2] ?? null;
  return {
    today: data.today,
    timeZone: data.timeZone,
    leaders: rows.slice(0, 3),
    yourRank,
    yourSeconds,
    aheadName: ahead?.name ?? null,
    gapSeconds: ahead ? Math.max(0, ahead.seconds - yourSeconds) : 0,
  };
}

/** Your leaderboard seconds at an instant (mirrors the client shell's math). */
export function yourLiveSecondsAt(data: LeaderboardData, at: Date): number {
  let extra = 0;
  const timer = data.yourTimer;
  if (timer.mode === "focus" && timer.countsToday) {
    if (timer.status === "paused") {
      extra = timer.accumulatedSeconds;
    } else if (timer.status === "running" && timer.startedAt) {
      extra =
        timer.accumulatedSeconds +
        Math.max(0, (at.getTime() - new Date(timer.startedAt).getTime()) / 1000);
    }
  }
  return Math.min(MAX_BOT_DAY_SECONDS, Math.round(data.yourCompletedSeconds + extra));
}
