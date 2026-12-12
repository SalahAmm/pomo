import { and, asc, eq, gt, gte, lt, lte, sql } from "drizzle-orm";
import { newId } from "@/lib/ids";
import type { Bot, BotDayStat, BotDefinition, Squad, SquadDefinition } from "@/lib/domain";
import type { Database } from "../client";
import { bots, squads } from "../schema";
import type { BotDayStatRow, BotRow, SquadRow } from "../schema";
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

export interface BotStatsAggregate {
  botId: string;
  totalSeconds: number;
  minDateKey: string;
}

/**
 * Per-bot lifetime sums over ALL stored day-stats (optionally only rows
 * after `afterDateKey` and/or before `beforeDateKey`). Used to grow displayed
 * lifetime hours honestly beyond the recent-history window the board loads
 * for charts. Callers pass `beforeDateKey: today` so today's still-in-progress
 * row stays out of completed-day sums; today is layered in live instead.
 */
export async function aggregateBotDayStats(
  db: Database,
  options: { afterDateKey?: string; beforeDateKey?: string } = {},
): Promise<Map<string, BotStatsAggregate>> {
  const conditions = [];
  if (options.afterDateKey) {
    conditions.push(gt(botDayStats.dateKey, options.afterDateKey));
  }
  if (options.beforeDateKey) {
    conditions.push(lt(botDayStats.dateKey, options.beforeDateKey));
  }
  const query = db
    .select({
      botId: botDayStats.botId,
      totalSeconds: sql<number>`coalesce(sum(${botDayStats.totalSeconds}), 0)`,
      minDateKey: sql<string>`min(${botDayStats.dateKey})`,
    })
    .from(botDayStats)
    .groupBy(botDayStats.botId);
  const rows = conditions.length ? await query.where(and(...conditions)) : await query;
  return new Map(
    rows.map((row) => [
      row.botId,
      {
        botId: row.botId,
        totalSeconds: Number(row.totalSeconds),
        minDateKey: row.minDateKey,
      },
    ]),
  );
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
