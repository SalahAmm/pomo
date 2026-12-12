import "server-only";

import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  assignBotSquadsAndAvatars,
  deleteUserMemories,
  ensureBots,
  ensureSquads,
  getMeta,
  getSettings,
  getTimerSnapshot,
  insertBotDayStats,
  insertChatMessage,
  insertChatQueueEntries,
  listAllFocusSessions,
  listBotDayStats,
  listBots,
  listBotMemories,
  listBotRelationships,
  listChatMessages,
  listDueChatQueue,
  listFriendships,
  markChatQueueDone,
  setMeta,
  toggleFriendship,
  touchBotRelationship,
  upsertBotMemories,
} from "@/db/repositories";
import type { Bot, BotDayStat, ChatMessage, Settings, Squad } from "@/lib/domain";
import { addDaysToKey, startOfDayInZone, toDateKey, todayKey } from "@/lib/dates";
import { formatSecondsAsMinutes } from "@/lib/format";
import { newId } from "@/lib/ids";
import { buildStreakSummary } from "@/features/streak/streak";
import { BOT_ROSTER, SQUAD_DEFINITIONS, tierForLifetimeHours } from "./bots";
import { planChatEventsForDate, directorRoll, type PlannedChatEvent } from "./chat-plan";
import {
  deriveUserStatFacts,
  extractUserFactsFromText,
  memoryDedupeKey,
  rankMemoriesForContext,
  relationshipDelta,
  type MemoryCandidate,
} from "./memory";
import { summarizeBot } from "./profile";
import {
  MAX_BOT_DAY_SECONDS,
  buildMissingDayStats,
  elapsedSecondsAt,
  generateDayPlan,
  hashString,
  liveMinutesInZone,
} from "./simulate";
import {
  TemplateBrain,
  getLocalLlmBrain,
  type BotBrain,
  type BotBrainContext,
} from "./ai/bot-brain";
import { isModelDownloaded } from "./ai/model-store";
import type {
  ChatMessageView,
  DayPlan,
  GroupResult,
  GroupsResult,
  LeaderboardData,
  LeaderboardEntry,
  LeaderboardResult,
  YourTimerLive,
} from "./types";

const HISTORY_DAYS = 90;
const CHAT_BACKFILL_DAYS = 3;

const rosterBySlug = new Map(BOT_ROSTER.map((bot) => [bot.slug, bot]));
const templateBrain = new TemplateBrain();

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
  botById: Map<string, Bot>;
  botBySlug: Map<string, Bot>;
  squads: Squad[];
  squadById: Map<string, Squad>;
  squadBySlug: Map<string, Squad>;
  byBotDay: Map<string, BotDayStat[]>;
  ranksByDate: Map<string, number>;
  today: string;
  now: Date;
  friendBotIds: Set<string>;
  userLifetimeHours: number;
  homeSquadSlug: string;
  allSessions: Awaited<ReturnType<typeof listAllFocusSessions>>;
}

async function loadContext(
  options: { processChat?: boolean; chatBudgetMs?: number } = {},
): Promise<EnsuredContext | { enabled: false }> {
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
  const friendships = await listFriendships(db);
  const overrideSlug = await getMeta(db, "homeGroupSlug");
  const overrideSquad = overrideSlug ? squads.find((s) => s.slug === overrideSlug) : undefined;
  const homeSquadSlug =
    overrideSquad && userLifetimeHours >= overrideSquad.requiredHours
      ? overrideSquad.slug
      : tierForLifetimeHours(userLifetimeHours).slug;

  const ctx: EnsuredContext = {
    db,
    settings,
    bots,
    botById: new Map(bots.map((b) => [b.id, b])),
    botBySlug: new Map(bots.map((b) => [b.slug, b])),
    squads,
    squadById: new Map(squads.map((s) => [s.id, s])),
    squadBySlug: new Map(squads.map((s) => [s.slug, s])),
    byBotDay,
    ranksByDate: buildRanksByDate(bots, byBotDay),
    today,
    now,
    friendBotIds: new Set(friendships.map((f) => f.botId)),
    userLifetimeHours,
    homeSquadSlug,
    allSessions,
  };

  if (options.processChat) {
    await ensureChat(ctx, options.chatBudgetMs ?? (settings.aiChatEnabled ? 9_000 : 3_000));
  }
  return ctx;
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

function squadSlugOf(ctx: EnsuredContext, bot: Bot): string | null {
  const roster = rosterBySlug.get(bot.slug);
  return roster?.squadSlug ?? null;
}

function squadIdOf(ctx: EnsuredContext, bot: Bot): string | null {
  const slug = squadSlugOf(ctx, bot);
  return slug ? (ctx.squadBySlug.get(slug)?.id ?? null) : null;
}

/* ---------------- Chat queue: planning, generation, memory filing ---------------- */

function dueAtFor(dateKey: string, timeZone: string, minuteOfDay: number): Date {
  return new Date(startOfDayInZone(dateKey, timeZone).getTime() + minuteOfDay * 60_000);
}

async function fileMemories(
  ctx: EnsuredContext,
  bot: Bot,
  candidates: MemoryCandidate[],
  existingDedupe: Set<string>,
): Promise<void> {
  const rows = candidates
    .filter((c) => {
      const key = memoryDedupeKey({ botSlug: bot.slug, ...c });
      if (existingDedupe.has(key)) return false;
      existingDedupe.add(key);
      return true;
    })
    .map((c) => ({
      botId: bot.id,
      subjectKind: c.subjectKind,
      subjectKey: c.subjectKey,
      kind: c.kind,
      body: c.body,
      importance: c.importance,
      dedupeKey: memoryDedupeKey({ botSlug: bot.slug, ...c }),
    }));
  if (rows.length > 0) {
    await upsertBotMemories(ctx.db, rows);
  }
}

async function ensureChat(ctx: EnsuredContext, budgetMs: number): Promise<void> {
  const { db, settings, bots, today } = ctx;
  const timeZone = settings.timeZone;

  // 1) Plan queue entries for the last few days from deterministic day plans.
  const queueEntries = [];
  for (let offset = CHAT_BACKFILL_DAYS - 1; offset >= 0; offset -= 1) {
    const dateKey = addDaysToKey(today, -offset);
    const plannable = bots.map((bot) => ({
      bot,
      plan: generateDayPlan(bot, dateKey),
      squadSlug: squadSlugOf(ctx, bot),
    }));
    const events: PlannedChatEvent[] = planChatEventsForDate(plannable, dateKey);
    for (const event of events) {
      const bot = ctx.botBySlug.get(event.botSlug);
      if (!bot) continue;
      queueEntries.push({
        id: newId("bot"),
        scope: event.scope,
        squadId: event.scope === "squad" ? squadIdOf(ctx, bot) : null,
        botId: bot.id,
        dueAt: dueAtFor(dateKey, timeZone, event.dueMinuteOfDay),
        kind: event.kind,
        context: event.context,
        dedupeKey: event.dedupeKey,
        status: "pending" as const,
      });
    }
  }

  // 2) User-aware nudge: evening, nothing studied today, warm squadmate speaks.
  const userStats = computeUserStats(ctx, ctx.allSessions);
  const minuteNow = liveMinutesInZone(ctx.now, timeZone);
  if (minuteNow >= 18 * 60 && userStats.todaySeconds === 0) {
    const homeSquadBots = bots.filter((b) => squadSlugOf(ctx, b) === ctx.homeSquadSlug);
    const speaker = [...homeSquadBots].sort(
      (a, b) =>
        b.personality.voice.warmth - a.personality.voice.warmth || a.slug.localeCompare(b.slug),
    )[0];
    if (speaker) {
      queueEntries.push({
        id: newId("bot"),
        scope: "squad" as const,
        squadId: squadIdOf(ctx, speaker),
        botId: speaker.id,
        dueAt: ctx.now,
        kind: "nudge",
        context: { todaySeconds: 0 },
        dedupeKey: `nudge:${today}:${speaker.slug}`,
        status: "pending" as const,
      });
    }
  }

  // 2b) Friends sometimes DM first — a daily chance per friend, seeded.
  for (const bot of bots) {
    if (!ctx.friendBotIds.has(bot.id)) continue;
    const dedupeKey = `dmcheck:${today}:${bot.slug}`;
    if (directorRoll(dedupeKey) < 0.7) continue;
    queueEntries.push({
      id: newId("bot"),
      scope: "dm" as const,
      squadId: null,
      botId: bot.id,
      dueAt: dueAtFor(today, timeZone, Math.round(bot.personality.wakeHour * 60) + 90),
      kind: "dm-checkin",
      context: { dmBotId: bot.id },
      dedupeKey,
      status: "pending" as const,
    });
  }

  if (queueEntries.length > 0) {
    await insertChatQueueEntries(db, queueEntries);
  }

  // 3) Seed/file memories: bot goals (self) + user stat facts (if enabled).
  const allMemories = await listBotMemories(db);
  const dedupeSet = new Set(allMemories.map((m) => m.dedupeKey));
  for (const bot of bots) {
    await fileMemories(
      ctx,
      bot,
      bot.personality.goals.map((goal) => ({
        subjectKind: "self" as const,
        subjectKey: "",
        kind: "goal",
        body: goal,
        importance: 3,
      })),
      dedupeSet,
    );
  }
  if (settings.botsRememberMe) {
    const facts = deriveUserStatFacts(userStats);
    for (const bot of bots) {
      await fileMemories(ctx, bot, facts, dedupeSet);
    }
  }

  // 4) Consume due queue entries within the time budget.
  await processDueQueue(ctx, budgetMs);
}

function computeUserStats(
  ctx: EnsuredContext,
  sessions: Awaited<ReturnType<typeof listAllFocusSessions>>,
) {
  const { settings, today } = ctx;
  const completed = sessions.filter((s) => s.mode === "focus" && s.status === "completed");
  const todaySeconds = completed
    .filter((s) => toDateKey(new Date(s.startedAt), settings.timeZone) === today)
    .reduce((sum, s) => sum + s.actualSeconds, 0);

  const buckets = { morning: 0, afternoon: 0, evening: 0, night: 0 };
  for (const s of completed) {
    const minute = liveMinutesInZone(new Date(s.startedAt), settings.timeZone);
    if (minute < 12 * 60) buckets.morning += s.actualSeconds;
    else if (minute < 17 * 60) buckets.afternoon += s.actualSeconds;
    else if (minute < 21 * 60) buckets.evening += s.actualSeconds;
    else buckets.night += s.actualSeconds;
  }
  const sevenDaysAgo = addDaysToKey(today, -6);
  const last7Seconds = completed
    .filter((s) => {
      const key = toDateKey(new Date(s.startedAt), settings.timeZone);
      return key >= sevenDaysAgo && key <= today;
    })
    .reduce((sum, s) => sum + s.actualSeconds, 0);
  const streak = buildStreakSummary(completed, settings.timeZone, today);

  return {
    todaySeconds,
    avg7Minutes: last7Seconds / 7 / 60,
    sessionHourBuckets: buckets,
    currentStreakDays: streak.current,
  };
}

async function generateWithFallback(
  ctx: EnsuredContext,
  brainContext: BotBrainContext,
  timeoutMs: number,
): Promise<{ text: string; generatedBy: string }> {
  const { settings } = ctx;
  if (settings.aiChatEnabled && isModelDownloaded(settings.aiModelId)) {
    const brain: BotBrain = getLocalLlmBrain(settings.aiModelId);
    try {
      const result = await Promise.race([
        brain.generate(brainContext),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
      ]);
      if (result) {
        return { text: result, generatedBy: brain.id };
      }
    } catch {
      // fall through to template
    }
  }
  const text = (await templateBrain.generate(brainContext)) ?? "";
  return { text, generatedBy: "template" };
}

async function processDueQueue(ctx: EnsuredContext, budgetMs: number): Promise<void> {
  const { db, settings } = ctx;
  const aiMode = settings.aiChatEnabled && isModelDownloaded(settings.aiModelId);
  const maxItems = aiMode ? 4 : 40;
  const startedAt = Date.now();
  const due = await listDueChatQueue(db, new Date(), maxItems * 3);
  const planCache = new Map<string, DayPlan>();
  const planFor = (bot: Bot, dateKey: string): DayPlan => {
    const key = `${bot.id}|${dateKey}`;
    let plan = planCache.get(key);
    if (!plan) {
      plan = generateDayPlan(bot, dateKey);
      planCache.set(key, plan);
    }
    return plan;
  };

  let processed = 0;
  for (const entry of due) {
    if (processed >= maxItems) break;
    if (Date.now() - startedAt > budgetMs && processed > 0) break;
    const bot = ctx.botById.get(entry.botId);
    if (!bot) continue;

    const dateKey = toDateKey(entry.dueAt, settings.timeZone);
    const minuteOfDay = liveMinutesInZone(entry.dueAt, settings.timeZone);
    const plan = planFor(bot, dateKey);
    const liveSeconds = elapsedSecondsAt(plan, minuteOfDay);

    const totals = ctx.bots
      .map((b) => ({ bot: b, plan: planFor(b, dateKey) }))
      .map(({ bot: b, plan: p }) => ({ slug: b.slug, seconds: elapsedSecondsAt(p, minuteOfDay) }))
      .sort((a, b) => b.seconds - a.seconds);
    const rankGlobal = totals.findIndex((t) => t.slug === bot.slug) + 1;

    const recent = await listChatMessages(db, {
      scope: entry.scope,
      squadId: entry.squadId,
      dmBotId:
        entry.scope === "dm"
          ? typeof entry.context["dmBotId"] === "string"
            ? entry.context["dmBotId"]
            : entry.botId
          : null,
      limit: 12,
    });
    const memories = await listBotMemories(db, bot.id);
    const queryText = `${entry.kind} ${JSON.stringify(entry.context).slice(0, 200)}`;
    const topMemories = rankMemoriesForContext(memories, queryText, entry.dueAt, 8);
    const relationships = await listBotRelationships(db, bot.id);
    const relToUser = relationships.find((r) => r.otherKey === "user") ?? null;

    const brainContext: BotBrainContext = {
      bot,
      kind: entry.kind,
      dedupeKey: entry.dedupeKey,
      eventContext: entry.context,
      userText:
        typeof entry.context["userText"] === "string" ? entry.context["userText"] : undefined,
      todayLiveSeconds: liveSeconds,
      todayTargetSeconds: plan.targetSeconds,
      memories: topMemories,
      recentMessages: recent.map((m) => ({
        senderName: m.botId ? (ctx.botById.get(m.botId)?.name ?? "Someone") : "You",
        body: m.body,
      })),
      rankGlobal: rankGlobal > 0 ? rankGlobal : null,
      rankSquad: null,
      squadName: entry.squadId ? (ctx.squadById.get(entry.squadId)?.name ?? null) : null,
      relationshipToUser: relToUser
        ? { affinity: relToUser.affinity, familiarity: relToUser.familiarity }
        : null,
    };

    const { text, generatedBy } = await generateWithFallback(
      ctx,
      brainContext,
      entry.kind === "reply" ? 15_000 : 25_000,
    );
    const replyToId =
      typeof entry.context["replyToId"] === "string" ? entry.context["replyToId"] : null;
    const threadRootId =
      typeof entry.context["threadRootId"] === "string" ? entry.context["threadRootId"] : replyToId;

    const message = await insertChatMessage(db, {
      scope: entry.scope,
      squadId: entry.squadId,
      botId: bot.id,
      dmBotId:
        entry.scope === "dm"
          ? typeof entry.context["dmBotId"] === "string"
            ? entry.context["dmBotId"]
            : bot.id
          : null,
      replyToId,
      threadRootId,
      body: text,
      kind: "message",
      eventKind: entry.kind,
      generatedBy,
      dedupeKey: `msg:${entry.dedupeKey}`,
      createdAt: entry.dueAt,
    });
    await markChatQueueDone(db, [entry.id]);
    processed += 1;
    if (!message) continue;

    // File durable memories from important moments.
    const dedupeSet = new Set((await listBotMemories(db, bot.id)).map((m) => m.dedupeKey));
    if (entry.kind === "wrap") {
      const total = Number(entry.context["totalSeconds"] ?? 0);
      const target = Number(entry.context["targetSeconds"] ?? 0);
      await fileMemories(
        ctx,
        bot,
        [
          {
            subjectKind: "self",
            subjectKey: "",
            kind: "episode",
            body: `On ${dateKey} ${bot.name.split(" ")[0]} studied ${formatSecondsAsMinutes(total)} (target ${formatSecondsAsMinutes(target)}).`,
            importance: total >= target && target > 0 ? 4 : 3,
          },
        ],
        dedupeSet,
      );
    }
    if (entry.kind === "overtake") {
      const passedName = String(entry.context["passedName"] ?? "someone");
      const passedSlug = String(entry.context["passedSlug"] ?? "");
      if (passedSlug) {
        await fileMemories(
          ctx,
          bot,
          [
            {
              subjectKind: "bot",
              subjectKey: passedSlug,
              kind: "episode",
              body: `${bot.name.split(" ")[0]} passed ${passedName} on the board on ${dateKey}.`,
              importance: 4,
            },
          ],
          dedupeSet,
        );
        await touchBotRelationship(
          db,
          bot.id,
          passedSlug,
          relationshipDelta({ kind: entry.kind, otherIsUser: false }),
        );
      }
    }
    if (entry.kind === "reply" && settings.botsRememberMe) {
      const userText = brainContext.userText ?? "";
      const encouragement = /(tired|stress|exam|help|hard)/i.test(userText);
      await touchBotRelationship(
        db,
        bot.id,
        "user",
        relationshipDelta({
          kind: entry.kind,
          otherIsUser: true,
          messageIsEncouragement: encouragement,
        }),
      );
    }

    // Bot-to-bot thread continuation.
    const depth =
      typeof entry.context["threadDepth"] === "number" ? entry.context["threadDepth"] : 0;
    const canContinue =
      entry.scope !== "dm" && ["smalltalk", "morning-plan", "reply", "thread"].includes(entry.kind);
    if (
      canContinue &&
      depth < 2 &&
      directorRoll(`${entry.dedupeKey}:continue`) < 0.2 + bot.personality.voice.verbosity * 0.35
    ) {
      const peers =
        entry.scope === "squad"
          ? ctx.bots.filter((b) => b.id !== bot.id && squadIdOf(ctx, b) === entry.squadId)
          : ctx.bots.filter((b) => b.id !== bot.id);
      const pickIndex = Math.abs(hashString(entry.dedupeKey)) % Math.max(1, peers.length);
      const responder = peers[pickIndex];
      if (responder) {
        const dueAt = new Date(
          entry.dueAt.getTime() + (2 + directorRoll(`${entry.dedupeKey}:delay`) * 4) * 60_000,
        );
        await insertChatQueueEntries(db, [
          {
            id: newId("bot"),
            scope: entry.scope,
            squadId: entry.squadId,
            botId: responder.id,
            dueAt,
            kind: "thread",
            context: {
              otherFirstName: bot.name.split(" ")[0] ?? bot.name,
              topic: String(entry.context["topic"] ?? responder.personality.goals[0] ?? "studying"),
              replyToId: message.id,
              threadRootId: message.threadRootId ?? message.id,
              threadDepth: depth + 1,
            },
            dedupeKey: `thread:${message.id}`,
            status: "pending" as const,
          },
        ]);
      }
    }
  }
}

/* ---------------- Views ---------------- */

function toChatView(ctx: EnsuredContext, message: ChatMessage): ChatMessageView {
  const bot = message.botId ? ctx.botById.get(message.botId) : undefined;
  return {
    id: message.id,
    scope: message.scope,
    squadSlug: message.squadId ? (ctx.squadById.get(message.squadId)?.slug ?? null) : null,
    dmBotSlug: message.dmBotId ? (ctx.botById.get(message.dmBotId)?.slug ?? null) : null,
    botSlug: bot?.slug ?? null,
    senderName: bot?.name ?? "You",
    senderColor: bot?.color ?? "#B42318",
    body: message.body,
    kind: message.kind,
    replyToId: message.replyToId,
    createdAt: message.createdAt,
  };
}

async function buildEntries(
  ctx: EnsuredContext,
  bots: Bot[],
  allMemoriesByBot: Map<string, Awaited<ReturnType<typeof listBotMemories>>>,
  relsByBot: Map<string, Awaited<ReturnType<typeof listBotRelationships>>>,
): Promise<LeaderboardEntry[]> {
  const minuteOfDay = liveMinutesInZone(ctx.now, ctx.settings.timeZone);
  return bots.map((bot) => {
    const plan = generateDayPlan(bot, ctx.today);
    const liveSeconds = elapsedSecondsAt(plan, minuteOfDay);
    const summary = summarizeBot({
      days: ctx.byBotDay.get(bot.id) ?? [],
      todayKey: ctx.today,
      todayLiveSeconds: liveSeconds,
      personality: bot.personality,
      ranksByDate: ctx.ranksByDate,
      botId: bot.id,
    });
    const memories = rankMemoriesForContext(
      allMemoriesByBot.get(bot.id) ?? [],
      bot.personality.goals.join(" "),
      ctx.now,
      4,
    );
    const relToUser = (relsByBot.get(bot.id) ?? []).find((r) => r.otherKey === "user");
    return {
      bot,
      plan,
      profile: {
        ...summary,
        isFriend: ctx.friendBotIds.has(bot.id),
        goalsTop: bot.personality.goals.slice(0, 3),
        memoriesTop: memories.map((m) => m.body),
        affinityToUser: relToUser?.affinity ?? 0,
        familiarityWithUser: relToUser?.familiarity ?? 0,
      },
    };
  });
}

async function yourTotals(ctx: EnsuredContext) {
  const sessions = ctx.allSessions;
  const todaySessions = sessions.filter(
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

/* ---------------- Public API ---------------- */

export async function getLeaderboardData(): Promise<LeaderboardResult> {
  const ctx = await loadContext({ processChat: true });
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const [allMemories, allRels] = await Promise.all([
    listBotMemories(ensured.db),
    listBotRelationships(ensured.db),
  ]);
  const memoriesByBot = groupBy(allMemories, (m) => m.botId);
  const relsByBot = groupBy(allRels, (r) => r.botId);
  const entries = await buildEntries(ensured, ensured.bots, memoriesByBot, relsByBot);
  const totals = await yourTotals(ensured);
  const globalChat = (await listChatMessages(ensured.db, { scope: "global", limit: 40 })).map((m) =>
    toChatView(ensured, m),
  );

  const data: LeaderboardData = {
    enabled: true,
    today: ensured.today,
    timeZone: ensured.settings.timeZone,
    serverNow: ensured.now.toISOString(),
    entries,
    ...totals,
  };
  return {
    ...data,
    squads: ensured.squads,
    homeSquadSlug: ensured.homeSquadSlug,
    globalChat,
  };
}

export async function getGroupData(squadSlug: string): Promise<GroupResult> {
  const ctx = await loadContext({ processChat: true });
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const squad = ensured.squadBySlug.get(squadSlug);
  if (!squad) {
    return { notFound: true };
  }
  const [allMemories, allRels] = await Promise.all([
    listBotMemories(ensured.db),
    listBotRelationships(ensured.db),
  ]);
  const members = ensured.bots.filter((b) => squadIdOf(ensured, b) === squad.id);
  const entries = await buildEntries(
    ensured,
    members,
    groupBy(allMemories, (m) => m.botId),
    groupBy(allRels, (r) => r.botId),
  );
  const totals = await yourTotals(ensured);
  const chat = (
    await listChatMessages(ensured.db, { scope: "squad", squadId: squad.id, limit: 40 })
  ).map((m) => toChatView(ensured, m));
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
    chat,
  };
}

export async function getChatData(
  scope: "global" | "squad" | "dm",
  squadSlug?: string,
  dmBotSlug?: string,
): Promise<ChatMessageView[]> {
  const ctx = await loadContext({ processChat: true, chatBudgetMs: 9_000 });
  if ("enabled" in ctx && ctx.enabled === false) {
    return [];
  }
  const ensured = ctx as EnsuredContext;
  const squadId =
    scope === "squad" && squadSlug ? (ensured.squadBySlug.get(squadSlug)?.id ?? null) : null;
  const dmBotId =
    scope === "dm" && dmBotSlug ? (ensured.botBySlug.get(dmBotSlug)?.id ?? null) : null;
  const messages = await listChatMessages(ensured.db, { scope, squadId, dmBotId, limit: 40 });
  return messages.map((m) => toChatView(ensured, m));
}

export async function postUserMessage(input: {
  text: string;
  scope: "global" | "squad" | "dm";
  squadSlug?: string;
  dmBotSlug?: string;
}): Promise<{ userMessage: ChatMessageView; reply: ChatMessageView | null }> {
  const ctx = await loadContext({ processChat: false });
  if ("enabled" in ctx && ctx.enabled === false) {
    throw new Error("Leaderboard is off.");
  }
  const ensured = ctx as EnsuredContext;
  const text = input.text.trim().slice(0, 500);
  if (!text) {
    throw new Error("Message is empty.");
  }
  const squadId =
    input.scope === "squad"
      ? input.squadSlug
        ? ensured.squadBySlug.get(input.squadSlug)?.id
        : undefined
      : null;
  if (input.scope === "squad" && !squadId) {
    throw new Error("Unknown squad.");
  }
  const dmBot =
    input.scope === "dm" && input.dmBotSlug ? ensured.botBySlug.get(input.dmBotSlug) : undefined;
  if (input.scope === "dm" && !dmBot) {
    throw new Error("Unknown friend.");
  }

  const userMessage = await insertChatMessage(ensured.db, {
    scope: input.scope,
    squadId: squadId ?? null,
    botId: null,
    dmBotId: dmBot?.id ?? null,
    body: text,
    kind: "message",
    generatedBy: "user",
  });
  if (!userMessage) {
    throw new Error("Could not post message.");
  }

  // File facts about the user from what they just said.
  if (ensured.settings.botsRememberMe) {
    const facts = extractUserFactsFromText(text);
    if (facts.length > 0) {
      const existing = new Set((await listBotMemories(ensured.db)).map((m) => m.dedupeKey));
      for (const bot of ensured.bots) {
        await fileMemories(ensured, bot, facts, existing);
      }
    }
  }

  // Pick a responder: seeded by the message id so it's stable per message.
  // DMs always go to the friend the thread belongs to.
  const candidates =
    input.scope === "dm"
      ? [dmBot!]
      : input.scope === "squad"
        ? ensured.bots.filter((b) => squadIdOf(ensured, b) === squadId)
        : ensured.bots;
  const sorted = [...candidates].sort((a, b) => a.slug.localeCompare(b.slug));
  const responder = sorted[Math.abs(hashString(userMessage.id)) % Math.max(1, sorted.length)];
  let reply: ChatMessageView | null = null;
  if (responder) {
    await insertChatQueueEntries(ensured.db, [
      {
        id: newId("bot"),
        scope: input.scope,
        squadId: squadId ?? null,
        botId: responder.id,
        dueAt: new Date(),
        kind: "reply",
        context: {
          userText: text,
          userMessageId: userMessage.id,
          replyToId: userMessage.id,
          threadRootId: userMessage.id,
          threadDepth: 0,
          ...(dmBot ? { dmBotId: dmBot.id } : {}),
        },
        dedupeKey: `reply:${userMessage.id}`,
        status: "pending" as const,
      },
    ]);
    await processDueQueue(ensured, 16_000);
    const messages = await listChatMessages(ensured.db, {
      scope: input.scope,
      squadId: squadId ?? null,
      dmBotId: dmBot?.id ?? null,
      limit: 10,
    });
    const replyRow = [...messages].reverse().find((m) => m.replyToId === userMessage.id && m.botId);
    reply = replyRow ? toChatView(ensured, replyRow) : null;
  }

  return { userMessage: toChatView(ensured, userMessage), reply };
}

export async function getGroupsData(): Promise<GroupsResult> {
  const ctx = await loadContext({ processChat: true });
  if ("enabled" in ctx && ctx.enabled === false) {
    return { enabled: false };
  }
  const ensured = ctx as EnsuredContext;
  const [allMemories, allRels] = await Promise.all([
    listBotMemories(ensured.db),
    listBotRelationships(ensured.db),
  ]);
  const entries = await buildEntries(
    ensured,
    ensured.bots,
    groupBy(allMemories, (m) => m.botId),
    groupBy(allRels, (r) => r.botId),
  );
  const totals = await yourTotals(ensured);

  const friends = [];
  const dmInitialBySlug: Record<string, ChatMessageView[]> = {};
  for (const botId of ensured.friendBotIds) {
    const bot = ensured.botById.get(botId);
    if (!bot) continue;
    const dmMessages = await listChatMessages(ensured.db, {
      scope: "dm",
      dmBotId: bot.id,
      limit: 25,
    });
    const last = dmMessages[dmMessages.length - 1];
    friends.push({
      bot,
      lastMessageBody: last?.body ?? null,
      lastMessageAt: last?.createdAt ?? null,
    });
    dmInitialBySlug[bot.slug] = dmMessages.map((m) => toChatView(ensured, m));
  }
  friends.sort((a, b) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? ""));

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
    friends,
    dmInitialBySlug,
    ...totals,
  };
}

export async function joinGroup(squadSlug: string): Promise<void> {
  const ctx = await loadContext({ processChat: false });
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

export async function toggleFriend(
  botSlug: string,
): Promise<{ isFriend: boolean; botSlug: string }> {
  const ctx = await loadContext({ processChat: false });
  if ("enabled" in ctx && ctx.enabled === false) {
    throw new Error("Leaderboard is off.");
  }
  const ensured = ctx as EnsuredContext;
  const bot = ensured.botBySlug.get(botSlug);
  if (!bot) {
    throw new Error("Unknown bot.");
  }
  const isFriend = await toggleFriendship(ensured.db, bot.id);
  return { isFriend, botSlug };
}

export async function forgetUserMemories(): Promise<void> {
  const ctx = await loadContext({ processChat: false });
  if ("enabled" in ctx && ctx.enabled === false) {
    return;
  }
  const ensured = ctx as EnsuredContext;
  await deleteUserMemories(ensured.db);
}

function groupBy<T>(items: T[], keyFn: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const key = keyFn(item);
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  return map;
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
