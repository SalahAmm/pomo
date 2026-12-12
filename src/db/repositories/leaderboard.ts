import { and, asc, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { newId } from "@/lib/ids";
import type {
  Bot,
  BotDayStat,
  BotDefinition,
  BotMemory,
  BotRelationship,
  ChatMessage,
  ChatQueueEntry,
  Friendship,
  Squad,
  SquadDefinition,
} from "@/lib/domain";
import type { Database } from "../client";
import {
  botMemories,
  botRelationships,
  bots,
  chatMessages,
  chatQueue,
  friendships,
  squads,
} from "../schema";
import type {
  BotDayStatRow,
  BotMemoryRow,
  BotRelationshipRow,
  BotRow,
  ChatMessageRow,
  ChatQueueRow,
  SquadRow,
} from "../schema";
import { botDayStats } from "../schema";

function mapBot(row: BotRow): Bot {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subject: row.subject,
    color: row.color,
    trait: row.trait,
    // Lifetime hours are seeded lore from the roster, not a DB column;
    // the service normalizes it over this placeholder.
    lifetimeHours: 0,
    squadId: row.squadId,
    avatarStyle: row.avatarStyle,
    avatarSeed: row.avatarSeed,
    personality: row.personality,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapSquad(row: SquadRow): Squad {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    motto: row.motto,
    color: row.color,
    requiredHours: row.requiredHours,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapBotDayStat(row: BotDayStatRow): BotDayStat {
  return {
    botId: row.botId,
    dateKey: row.dateKey,
    totalSeconds: row.totalSeconds,
    sessionCount: row.sessionCount,
    targetSeconds: row.targetSeconds,
    mood: row.mood,
  };
}

/**
 * Insert tier squads not yet present (matched by slug) and keep their
 * name/motto/color/requirement in sync with the code definitions, then
 * list all squads present in the DB.
 */
export async function ensureSquads(db: Database, definitions: SquadDefinition[]): Promise<Squad[]> {
  if (definitions.length > 0) {
    await db
      .insert(squads)
      .values(
        definitions.map((squad) => ({
          id: newId("bot"),
          slug: squad.slug,
          name: squad.name,
          motto: squad.motto,
          color: squad.color,
          requiredHours: squad.requiredHours,
        })),
      )
      .onConflictDoUpdate({
        target: squads.slug,
        set: {
          name: sql`excluded.name`,
          motto: sql`excluded.motto`,
          color: sql`excluded.color`,
          requiredHours: sql`excluded.required_hours`,
        },
      });
  }
  const rows = await db.select().from(squads).orderBy(asc(squads.slug));
  return rows.map(mapSquad);
}

export async function listSquads(db: Database): Promise<Squad[]> {
  const rows = await db.select().from(squads).orderBy(asc(squads.slug));
  return rows.map(mapSquad);
}

/**
 * Insert any roster bots not yet present (matched by slug), then list all
 * bots. `squadIdBySlug` stamps new bots with their drafted squad.
 */
export async function ensureBots(
  db: Database,
  roster: BotDefinition[],
  squadIdBySlug?: ReadonlyMap<string, string>,
): Promise<Bot[]> {
  if (roster.length > 0) {
    await db
      .insert(bots)
      .values(
        roster.map((bot) => ({
          id: newId("bot"),
          slug: bot.slug,
          name: bot.name,
          subject: bot.subject,
          color: bot.color,
          trait: bot.trait,
          squadId: squadIdBySlug?.get(bot.slug) ?? null,
          avatarStyle: "adventurer",
          avatarSeed: bot.slug,
          personality: bot.personality,
        })),
      )
      .onConflictDoNothing({ target: bots.slug });
  }
  const rows = await db.select().from(bots).orderBy(asc(bots.slug));
  return rows.map(mapBot);
}

export async function listBots(db: Database): Promise<Bot[]> {
  const rows = await db.select().from(bots).orderBy(asc(bots.slug));
  return rows.map(mapBot);
}

/** Backfill squad assignment + avatar seed for bots created before squads existed. */
export async function assignBotSquadsAndAvatars(
  db: Database,
  assignments: ReadonlyMap<string, string>,
): Promise<void> {
  const rows = await db
    .select({ id: bots.id, slug: bots.slug, squadId: bots.squadId, avatarSeed: bots.avatarSeed })
    .from(bots);
  for (const row of rows) {
    const patch: { squadId?: string; avatarSeed?: string } = {};
    const targetSquadId = assignments.get(row.slug);
    if (targetSquadId && targetSquadId !== row.squadId) {
      patch.squadId = targetSquadId;
    }
    if (!row.avatarSeed) {
      patch.avatarSeed = row.slug;
    }
    if (Object.keys(patch).length > 0) {
      await db.update(bots).set(patch).where(eq(bots.id, row.id));
    }
  }
}

/** Insert day-stat rows, skipping any (bot, date) already stored. */
export async function insertBotDayStats(db: Database, rowsToInsert: BotDayStat[]): Promise<number> {
  if (rowsToInsert.length === 0) {
    return 0;
  }
  const chunkSize = 500;
  let inserted = 0;
  for (let i = 0; i < rowsToInsert.length; i += chunkSize) {
    const chunk = rowsToInsert.slice(i, i + chunkSize);
    const insertedRows = await db
      .insert(botDayStats)
      .values(chunk)
      .onConflictDoNothing({ target: [botDayStats.botId, botDayStats.dateKey] })
      .returning();
    inserted += insertedRows.length;
  }
  return inserted;
}

export interface ListBotDayStatsOptions {
  botId?: string;
  dateKey?: string;
  fromKey?: string;
  toKey?: string;
}

export async function listBotDayStats(
  db: Database,
  options: ListBotDayStatsOptions = {},
): Promise<BotDayStat[]> {
  const conditions = [];
  if (options.botId) {
    conditions.push(eq(botDayStats.botId, options.botId));
  }
  if (options.dateKey) {
    conditions.push(eq(botDayStats.dateKey, options.dateKey));
  }
  if (options.fromKey) {
    conditions.push(gte(botDayStats.dateKey, options.fromKey));
  }
  if (options.toKey) {
    conditions.push(lte(botDayStats.dateKey, options.toKey));
  }
  const query = db.select().from(botDayStats);
  const rows = conditions.length
    ? await query
        .where(and(...conditions))
        .orderBy(asc(botDayStats.dateKey), asc(botDayStats.botId))
    : await query.orderBy(asc(botDayStats.dateKey), asc(botDayStats.botId));
  return rows.map(mapBotDayStat);
}

/* ---------------- Chat ---------------- */

function mapChatMessage(row: ChatMessageRow): ChatMessage {
  return {
    id: row.id,
    scope: row.scope,
    squadId: row.squadId,
    botId: row.botId,
    dmBotId: row.dmBotId,
    replyToId: row.replyToId,
    threadRootId: row.threadRootId,
    body: row.body,
    kind: row.kind,
    eventKind: row.eventKind,
    generatedBy: row.generatedBy,
    dedupeKey: row.dedupeKey,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface ChatInsertInput {
  scope: ChatMessage["scope"];
  squadId: string | null;
  botId: string | null;
  dmBotId?: string | null;
  replyToId?: string | null;
  threadRootId?: string | null;
  body: string;
  kind?: ChatMessage["kind"];
  eventKind?: string | null;
  generatedBy?: string;
  dedupeKey?: string | null;
  createdAt?: Date;
}

export async function insertChatMessage(
  db: Database,
  input: ChatInsertInput,
): Promise<ChatMessage | null> {
  const rows = await db
    .insert(chatMessages)
    .values({
      id: newId("bot"),
      scope: input.scope,
      squadId: input.squadId,
      botId: input.botId,
      dmBotId: input.dmBotId ?? null,
      replyToId: input.replyToId ?? null,
      threadRootId: input.threadRootId ?? null,
      body: input.body,
      kind: input.kind ?? "message",
      eventKind: input.eventKind ?? null,
      generatedBy: input.generatedBy ?? "template",
      dedupeKey: input.dedupeKey ?? null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    })
    .onConflictDoNothing({ target: chatMessages.dedupeKey })
    .returning();
  return rows[0] ? mapChatMessage(rows[0]) : null;
}

export async function listChatMessages(
  db: Database,
  options: {
    scope: ChatMessage["scope"];
    squadId?: string | null;
    dmBotId?: string | null;
    limit?: number;
  },
): Promise<ChatMessage[]> {
  const conditions = [eq(chatMessages.scope, options.scope)];
  if (options.scope === "squad") {
    conditions.push(
      options.squadId ? eq(chatMessages.squadId, options.squadId) : isNull(chatMessages.squadId),
    );
  }
  if (options.scope === "dm") {
    conditions.push(
      options.dmBotId ? eq(chatMessages.dmBotId, options.dmBotId) : isNull(chatMessages.dmBotId),
    );
  }
  const rows = await db
    .select()
    .from(chatMessages)
    .where(and(...conditions))
    .orderBy(desc(chatMessages.createdAt), desc(chatMessages.id))
    .limit(options.limit ?? 40);
  return rows.map(mapChatMessage).reverse();
}

function mapChatQueueEntry(row: ChatQueueRow): ChatQueueEntry {
  return {
    id: row.id,
    scope: row.scope,
    squadId: row.squadId,
    botId: row.botId,
    dueAt: row.dueAt,
    kind: row.kind,
    context: row.context,
    dedupeKey: row.dedupeKey,
    status: row.status,
  };
}

export async function insertChatQueueEntries(
  db: Database,
  entries: ChatQueueEntry[],
): Promise<number> {
  const pending = entries.filter((e) => e.status === "pending");
  if (pending.length === 0) {
    return 0;
  }
  let inserted = 0;
  const chunkSize = 500;
  for (let i = 0; i < pending.length; i += chunkSize) {
    const chunk = pending.slice(i, i + chunkSize);
    const rows = await db
      .insert(chatQueue)
      .values(
        chunk.map((e) => ({
          id: e.id,
          scope: e.scope,
          squadId: e.squadId,
          botId: e.botId,
          dueAt: e.dueAt,
          kind: e.kind,
          context: e.context,
          dedupeKey: e.dedupeKey,
          status: e.status,
        })),
      )
      .onConflictDoNothing({ target: chatQueue.dedupeKey })
      .returning();
    inserted += rows.length;
  }
  return inserted;
}

export async function listDueChatQueue(
  db: Database,
  now: Date,
  limit: number,
): Promise<ChatQueueEntry[]> {
  // Most recently due first: today's conversation materializes before older
  // backlog, which fills in over subsequent loads.
  const rows = await db
    .select()
    .from(chatQueue)
    .where(and(eq(chatQueue.status, "pending"), lte(chatQueue.dueAt, now)))
    .orderBy(desc(chatQueue.dueAt))
    .limit(limit);
  return rows.map(mapChatQueueEntry);
}

export async function markChatQueueDone(db: Database, ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  await db.update(chatQueue).set({ status: "done" }).where(inArray(chatQueue.id, ids));
}

export async function countPendingChatQueue(db: Database): Promise<number> {
  const rows = await db
    .select({ id: chatQueue.id })
    .from(chatQueue)
    .where(eq(chatQueue.status, "pending"))
    .limit(10000);
  return rows.length;
}

/* ---------------- Memory & relationships ---------------- */

function mapBotMemory(row: BotMemoryRow): BotMemory {
  return {
    id: row.id,
    botId: row.botId,
    subjectKind: row.subjectKind,
    subjectKey: row.subjectKey,
    kind: row.kind,
    body: row.body,
    importance: row.importance,
    dedupeKey: row.dedupeKey,
    lastSeenAt: row.lastSeenAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export interface BotMemoryInsert {
  botId: string;
  subjectKind: BotMemory["subjectKind"];
  subjectKey: string;
  kind: string;
  body: string;
  importance: number;
  dedupeKey: string;
}

export async function upsertBotMemories(
  db: Database,
  memories: BotMemoryInsert[],
): Promise<number> {
  if (memories.length === 0) return 0;
  let touched = 0;
  for (const memory of memories) {
    const now = new Date();
    const rows = await db
      .insert(botMemories)
      .values({
        id: newId("bot"),
        botId: memory.botId,
        subjectKind: memory.subjectKind,
        subjectKey: memory.subjectKey,
        kind: memory.kind,
        body: memory.body,
        importance: memory.importance,
        dedupeKey: memory.dedupeKey,
        lastSeenAt: now,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: botMemories.dedupeKey,
        set: {
          body: memory.body,
          importance: sql`greatest(${botMemories.importance}, ${memory.importance})`,
          lastSeenAt: now,
          updatedAt: now,
        },
      })
      .returning();
    touched += rows.length;
  }
  return touched;
}

export async function listBotMemories(db: Database, botId?: string): Promise<BotMemory[]> {
  const query = db.select().from(botMemories);
  const rows = botId
    ? await query
        .where(eq(botMemories.botId, botId))
        .orderBy(desc(botMemories.importance), desc(botMemories.updatedAt))
    : await query.orderBy(desc(botMemories.importance), desc(botMemories.updatedAt));
  return rows.map(mapBotMemory);
}

export async function deleteUserMemories(db: Database): Promise<number> {
  const rows = await db
    .delete(botMemories)
    .where(eq(botMemories.subjectKind, "user"))
    .returning({ id: botMemories.id });
  await db.delete(botRelationships).where(eq(botRelationships.otherKey, "user"));
  return rows.length;
}

function mapBotRelationship(row: BotRelationshipRow): BotRelationship {
  return {
    botId: row.botId,
    otherKey: row.otherKey,
    affinity: row.affinity,
    familiarity: row.familiarity,
    lastAt: row.lastAt ? row.lastAt.toISOString() : null,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function listBotRelationships(
  db: Database,
  botId?: string,
): Promise<BotRelationship[]> {
  const rows = botId
    ? await db.select().from(botRelationships).where(eq(botRelationships.botId, botId))
    : await db.select().from(botRelationships);
  return rows.map(mapBotRelationship);
}

export async function touchBotRelationship(
  db: Database,
  botId: string,
  otherKey: string,
  affinityDelta: number,
): Promise<void> {
  const now = new Date();
  const existing = await db
    .select()
    .from(botRelationships)
    .where(and(eq(botRelationships.botId, botId), eq(botRelationships.otherKey, otherKey)))
    .limit(1);
  const row = existing[0];
  if (!row) {
    await db.insert(botRelationships).values({
      botId,
      otherKey,
      affinity: Math.max(-100, Math.min(100, affinityDelta)),
      familiarity: 1,
      lastAt: now,
      updatedAt: now,
    });
    return;
  }
  await db
    .update(botRelationships)
    .set({
      affinity: Math.max(-100, Math.min(100, row.affinity + affinityDelta)),
      familiarity: row.familiarity + 1,
      lastAt: now,
      updatedAt: now,
    })
    .where(and(eq(botRelationships.botId, botId), eq(botRelationships.otherKey, otherKey)));
}

/* ---------------- Friendships ---------------- */

export async function listFriendships(db: Database): Promise<Friendship[]> {
  const rows = await db.select().from(friendships).orderBy(asc(friendships.createdAt));
  return rows.map((row) => ({ botId: row.botId, createdAt: row.createdAt.toISOString() }));
}

/** Toggle a friendship; returns true if the bot is now a friend. */
export async function toggleFriendship(db: Database, botId: string): Promise<boolean> {
  const existing = await db.select().from(friendships).where(eq(friendships.botId, botId)).limit(1);
  if (existing[0]) {
    await db.delete(friendships).where(eq(friendships.botId, botId));
    return false;
  }
  await db.insert(friendships).values({ botId });
  return true;
}
