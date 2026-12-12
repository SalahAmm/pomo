import "server-only";

import { cache } from "react";
import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  aggregateBotDayStats,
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
import { addDaysToKey, startOfWeekKey, toDateKey, todayKey } from "@/lib/dates";
import { BOT_ROSTER, SQUAD_DEFINITIONS, tierForLifetimeHours } from "./bots";
import { summarizeBot } from "./profile";
import {
  MAX_BOT_DAY_SECONDS,
  buildMissingDayStats,
  buildPlanContext,
  daysBetweenKeys,
  elapsedSecondsAt,
  generateDayPlan,
  liveMinutesInZone,
} from "./simulate";
import {
  LEAGUE_YOU_ID,
  MAX_LEAGUE_WALK_WEEKS,
  botParSeconds,
  buildStandings,
  deriveLeaguePath,
  pickRival,
  rankMovement,
  tiersAscending,
  userParSeconds,
  yourRank,
  type LeagueCompetitor,
  type LeagueStanding,
} from "./league";
import type {
  DayPlan,
  GroupResult,
  GroupsResult,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardResult,
  LeagueView,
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
  let bots = (await listBots(db)).map(normalizeBot);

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

  // Displayed lifetime = seeded baseline + completed days generated after
  // the initial backfill window (the first HISTORY_DAYS days recorded in the
  // DB, already counted in the baseline). Today's row is excluded here —
  // like profile.ts, today is layered in live by the shells — so accumulated
  // hours never count today's planned total plus today's elapsed time.
  // Aggregates span all stored rows, not just the recent window loaded above
  // for charts.
  const totals = await aggregateBotDayStats(db);
  const installDate = [...totals.values()].reduce(
    (min, agg) => (agg.minDateKey < min ? agg.minDateKey : min),
    today,
  );
  const windowEnd = addDaysToKey(installDate, HISTORY_DAYS - 1);
  const completedAfterWindow = await aggregateBotDayStats(db, {
    afterDateKey: windowEnd,
    beforeDateKey: today,
  });
  bots = bots.map((bot) => {
    const addedSeconds = completedAfterWindow.get(bot.id)?.totalSeconds ?? 0;
    return addedSeconds > 0
      ? { ...bot, lifetimeHours: bot.lifetimeHours + addedSeconds / 3600 }
      : bot;
  });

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

/** Per-request memo: Today + race card + board share one context load. */
const loadContextCached = cache(async () => loadContext());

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
  const planCtx = buildPlanContext(ctx.bots);
  return bots.map((bot) => {
    const plan: DayPlan = generateDayPlan(bot, ctx.today, planCtx);
    const liveSeconds = elapsedSecondsAt(plan, minuteOfDay);
    const summary = summarizeBot({
      days: ctx.byBotDay.get(bot.id) ?? [],
      todayKey: ctx.today,
      todayLiveSeconds: liveSeconds,
      personality: bot.personality,
      ranksByDate: ctx.ranksByDate,
      botId: bot.id,
    });
    const nearestRival = ctx.bots
      .filter((peer) => peer.slug !== bot.slug && peer.squadSlug === bot.squadSlug)
      .filter((peer) => peer.lifetimeHours > bot.lifetimeHours)
      .sort((a, b) => a.lifetimeHours - b.lifetimeHours)[0];
    const examInsight = ((): string | null => {
      if (!bot.examDate) return null;
      const daysToExam = daysBetweenKeys(ctx.today, bot.examDate);
      if (daysToExam >= 0 && daysToExam <= 30) return `Exam in ${daysToExam}d`;
      if (daysToExam < 0 && daysToExam >= -5) return "Post-exam recovery";
      return null;
    })();
    return {
      bot,
      plan,
      profile: {
        ...summary,
        goalsTop: bot.personality.goals.slice(0, 3),
        insights: [
          ...summary.insights,
          ...(examInsight ? [examInsight] : []),
          ...(nearestRival
            ? [
                `Nearest rival: ${nearestRival.name.split(" ")[0]} (${Math.round(nearestRival.lifetimeHours - bot.lifetimeHours)}h ahead)`,
              ]
            : []),
        ],
      },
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

  let liveExtra = 0;
  if (yourTimer.mode === "focus" && yourTimer.countsToday) {
    if (yourTimer.status === "paused") {
      liveExtra = yourTimer.accumulatedSeconds;
    } else if (yourTimer.status === "running" && yourTimer.startedAt) {
      liveExtra =
        yourTimer.accumulatedSeconds +
        Math.max(0, (ctx.now.getTime() - new Date(yourTimer.startedAt).getTime()) / 1000);
    }
  }
  const weekStart = startOfWeekKey(ctx.today, ctx.settings.weekStartsOn);
  const completedLast7 = ctx.allSessions
    .filter((s) => s.mode === "focus" && s.status === "completed")
    .filter((s) => {
      const key = toDateKey(new Date(s.startedAt), ctx.settings.timeZone);
      return key >= weekStart && key <= ctx.today;
    })
    .reduce((sum, s) => sum + s.actualSeconds, 0);

  return {
    yourCompletedSeconds,
    yourSessionCount: todaySessions.length,
    yourTimer,
    yourWeekSeconds: completedLast7 + liveExtra,
    yourTodaySeconds: Math.min(MAX_BOT_DAY_SECONDS, yourCompletedSeconds + liveExtra),
  };
}

function userSecondsByDate(ctx: EnsuredContext): Map<string, number> {
  const map = new Map<string, number>();
  for (const session of ctx.allSessions) {
    if (session.mode !== "focus" || session.status !== "completed") continue;
    const day = toDateKey(new Date(session.startedAt), ctx.settings.timeZone);
    map.set(day, (map.get(day) ?? 0) + session.actualSeconds);
  }
  for (const [day, seconds] of map) {
    map.set(day, Math.min(MAX_BOT_DAY_SECONDS, seconds));
  }
  return map;
}

function buildLeague(
  ctx: EnsuredContext,
  totals: Awaited<ReturnType<typeof yourTotals>>,
): LeagueView {
  const tiers = tiersAscending(SQUAD_DEFINITIONS);
  const tierIndexBySlug = new Map(tiers.map((tier, index) => [tier.slug, index]));
  const botsByTier = new Map<string, Bot[]>();
  for (const tier of tiers) {
    botsByTier.set(
      tier.slug,
      ctx.bots.filter((bot) => bot.squadSlug === tier.slug),
    );
  }
  const planCtx = buildPlanContext(ctx.bots);
  const minuteOfDay = liveMinutesInZone(ctx.now, ctx.settings.timeZone);
  const byDate = userSecondsByDate(ctx);
  const userPar = userParSeconds(ctx.settings.dailyGoalMinutes);

  const competitorsFor = (tierSlug: string): LeagueCompetitor[] => [
    { id: LEAGUE_YOU_ID, name: "You", parSeconds: userPar },
    ...(botsByTier.get(tierSlug) ?? []).map((bot) => ({
      id: bot.slug,
      name: bot.name,
      color: bot.color,
      parSeconds: botParSeconds(bot.personality.baseMeanMinutes),
    })),
  ];

  const todaySecondsCache = new Map<string, number>();
  const botTodaySeconds = (bot: Bot): number => {
    const cached = todaySecondsCache.get(bot.slug);
    if (cached !== undefined) return cached;
    const seconds = elapsedSecondsAt(generateDayPlan(bot, ctx.today, planCtx), minuteOfDay);
    todaySecondsCache.set(bot.slug, seconds);
    return seconds;
  };

  const secondsForTier =
    () =>
    (id: string, dateKey: string): number => {
      if (id === LEAGUE_YOU_ID) {
        return dateKey === ctx.today ? totals.yourTodaySeconds : (byDate.get(dateKey) ?? 0);
      }
      const bot = ctx.botBySlug.get(id);
      if (!bot) return 0;
      if (dateKey === ctx.today) return botTodaySeconds(bot);
      return Math.min(MAX_BOT_DAY_SECONDS, generateDayPlan(bot, dateKey, planCtx).totalSeconds);
    };

  const standingsCache = new Map<string, LeagueStanding[]>();
  const standingsFor = (
    weekStart: string,
    tierIndex: number,
    through: string,
  ): LeagueStanding[] => {
    const tier = tiers[tierIndex]!;
    const key = `${weekStart}|${tier.slug}|${through}`;
    const hit = standingsCache.get(key);
    if (hit) return hit;
    const rows = buildStandings(competitorsFor(tier.slug), secondsForTier(), weekStart, through);
    standingsCache.set(key, rows);
    return rows;
  };

  const weekStartsOn = ctx.settings.weekStartsOn;
  const currentWeekStart = startOfWeekKey(ctx.today, weekStartsOn);
  const earliestDay = [...byDate.keys()].sort()[0];
  const earliestWeek = earliestDay ? startOfWeekKey(earliestDay, weekStartsOn) : currentWeekStart;
  const capWeek = addDaysToKey(currentWeekStart, -7 * MAX_LEAGUE_WALK_WEEKS);
  const walkStart = earliestWeek > capWeek ? earliestWeek : capWeek;

  let secondsBefore = 0;
  for (const [day, seconds] of byDate) {
    if (day < walkStart) secondsBefore += seconds;
  }
  const initialTierIndex =
    tierIndexBySlug.get(tierForLifetimeHours(secondsBefore / 3600).slug) ?? 0;

  const { currentTierIndex, previous } = deriveLeaguePath({
    startWeekStart: walkStart,
    currentWeekStart,
    initialTierIndex,
    tierCount: tiers.length,
    fieldSize: 6,
    rankForWeek: (weekStart, tierIndex) =>
      yourRank(standingsFor(weekStart, tierIndex, addDaysToKey(weekStart, 6))),
  });

  const tier = tiers[currentTierIndex]!;
  const current = standingsFor(currentWeekStart, currentTierIndex, ctx.today);
  const yesterday =
    ctx.today > currentWeekStart
      ? standingsFor(currentWeekStart, currentTierIndex, addDaysToKey(ctx.today, -1))
      : current;
  const movement = rankMovement(current, yesterday);
  const competitorById = new Map(competitorsFor(tier.slug).map((c) => [c.id, c]));
  const youStanding = current.find((s) => s.id === LEAGUE_YOU_ID);
  const leaderScore = current[0]?.score ?? 0;

  let previousView: LeagueView["previous"] = null;
  if (previous) {
    const prevRows = standingsFor(
      previous.weekStart,
      previous.tierIndex,
      addDaysToKey(previous.weekStart, 6),
    );
    const champion = prevRows[0];
    previousView = {
      weekStart: previous.weekStart,
      tierSlug: tiers[previous.tierIndex]!.slug,
      tierName: tiers[previous.tierIndex]!.name,
      championId: champion?.id ?? LEAGUE_YOU_ID,
      championName:
        champion?.id === LEAGUE_YOU_ID || !champion
          ? "You"
          : (ctx.botBySlug.get(champion.id)?.name ?? champion.id),
      yourRank: previous.yourRank,
      yourScore: prevRows.find((s) => s.id === LEAGUE_YOU_ID)?.score ?? 0,
      movedUp: currentTierIndex > previous.tierIndex,
      movedDown: currentTierIndex < previous.tierIndex,
    };
  }

  const rivalPick = pickRival(current);
  const rivalStanding = rivalPick?.standing;
  const rivalCompetitor = rivalStanding ? competitorById.get(rivalStanding.id) : undefined;

  return {
    slug: tier.slug,
    name: tier.name,
    timeZone: ctx.settings.timeZone,
    tierIndex: currentTierIndex,
    tierCount: tiers.length,
    weekStart: currentWeekStart,
    weekEnd: addDaysToKey(currentWeekStart, 6),
    standings: current.map((standing) => ({
      id: standing.id,
      name: competitorById.get(standing.id)?.name ?? standing.id,
      color: competitorById.get(standing.id)?.color ?? null,
      rank: standing.rank,
      score: standing.score,
      seconds: standing.seconds,
      movement: movement[standing.id] ?? 0,
      gapToLeader: Math.max(0, leaderScore - standing.score),
    })),
    yourRank: youStanding?.rank ?? current.length,
    yourScore: youStanding?.score ?? 0,
    yourSeconds: youStanding?.seconds ?? 0,
    rival:
      rivalPick && rivalStanding && rivalCompetitor
        ? {
            slug: rivalStanding.id,
            name: rivalCompetitor.name,
            color: rivalCompetitor.color ?? "",
            mode: rivalPick.mode,
            scoreGap: Math.abs((youStanding?.score ?? 0) - rivalStanding.score),
            secondsGap: Math.abs((youStanding?.seconds ?? 0) - rivalStanding.seconds),
          }
        : null,
    previous: previousView,
  };
}

export async function getLeaderboardData(): Promise<LeaderboardResult> {
  const ctx = await loadContextCached();
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  // Main board ships slim profiles (no chart arrays); the full profile is
  // fetched lazily when a rival's dialog opens (see getBotEntry).
  const entries = buildEntries(ensured, ensured.bots).map((entry) => ({
    ...entry,
    profile: { ...entry.profile, last14: [], recent: [] },
  }));
  const totals = await yourTotals(ensured);
  const data: LeaderboardData = {
    enabled: true,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    entries,
    squads: ensured.squads,
    homeSquadSlug: ensured.homeSquadSlug,
    userLifetimeHours: ensured.userLifetimeHours,
    ...totals,
  };
  return data;
}

/** Full entry (with chart history) for one bot, fetched when its profile opens. */
export async function getBotEntry(slug: string): Promise<LeaderboardEntry | null> {
  const ctx = await loadContextCached();
  if ("enabled" in ctx && ctx.enabled === false) {
    return null;
  }
  const ensured = ctx as EnsuredContext;
  const bot = ensured.botBySlug.get(slug);
  if (!bot) return null;
  const [entry] = buildEntries(ensured, [bot]);
  return entry ?? null;
}

export async function getGroupData(squadSlug: string): Promise<GroupResult> {
  const ctx = await loadContextCached();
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
    league: buildLeague(ensured, totals),
  };
}

export async function getGroupsData(): Promise<GroupsResult> {
  const ctx = await loadContextCached();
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
  const ctx = await loadContextCached();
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
  behindName: string | null;
  behindGapSeconds: number;
  rival: {
    name: string;
    slug: string;
    color: string;
    mode: "chase" | "defend";
    scoreGap: number;
    secondsGap: number;
  } | null;
  leagueRank: number | null;
  leagueName: string | null;
}

/**
 * Compact snapshot for the Today-page race card; null when the board is off.
 * Light path: plans + live elapsed only, no profile aggregation.
 */
export async function getTodayRace(): Promise<TodayRace | null> {
  const ctx = await loadContextCached();
  if ("enabled" in ctx && ctx.enabled === false) {
    return null;
  }
  const ensured = ctx as EnsuredContext;
  const totals = await yourTotals(ensured);
  const data: LeaderboardData = {
    enabled: true,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    entries: [],
    squads: ensured.squads,
    homeSquadSlug: ensured.homeSquadSlug,
    userLifetimeHours: ensured.userLifetimeHours,
    ...totals,
  };
  const now = ensured.now;
  const minuteOfDay = liveMinutesInZone(now, data.timeZone);
  const yourSeconds = yourLiveSecondsAt(data, now);

  const planCtx = buildPlanContext(ensured.bots);
  const rows = ensured.bots
    .map((bot) => ({
      name: bot.name,
      slug: bot.slug,
      color: bot.color,
      seconds: elapsedSecondsAt(generateDayPlan(bot, data.today, planCtx), minuteOfDay),
    }))
    .sort((a, b) => b.seconds - a.seconds);

  const yourRank = rows.filter((row) => row.seconds > yourSeconds).length + 1;
  const ahead = rows[yourRank - 2] ?? null;
  const behind = rows[yourRank] ?? null;
  const league = buildLeague(ensured, totals);
  return {
    today: data.today,
    timeZone: data.timeZone,
    leaders: rows.slice(0, 3),
    yourRank,
    yourSeconds,
    aheadName: ahead?.name ?? null,
    gapSeconds: ahead ? Math.max(0, ahead.seconds - yourSeconds) : 0,
    behindName: behind?.name ?? null,
    behindGapSeconds: behind ? Math.max(0, yourSeconds - behind.seconds) : 0,
    rival: league.rival
      ? {
          name: league.rival.name,
          slug: league.rival.slug,
          color: league.rival.color,
          mode: league.rival.mode,
          scoreGap: league.rival.scoreGap,
          secondsGap: league.rival.secondsGap,
        }
      : null,
    leagueRank: league.yourRank,
    leagueName: league.name,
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
