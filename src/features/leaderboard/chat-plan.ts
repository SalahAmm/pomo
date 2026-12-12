import type { Bot } from "@/lib/domain";
import { elapsedSecondsAt, seededStream } from "./simulate";
import type { DayPlan } from "./types";

/**
 * Pure conversation director: from each bot's generated day plan, derive the
 * moments they would speak — morning intentions, finished blocks, evening
 * wrap-ups, rest-day sightings, and leaderboard overtakes. Presence falls out
 * of the plan: bots post at block boundaries and during breaks, never deep
 * inside a focus block. The service materializes these as queue entries with
 * real timestamps, so chat feels live without anything running while closed.
 */

export type ChatEventKind =
  "morning-plan" | "block-done" | "wrap" | "rest-day" | "smalltalk" | "overtake";

export interface PlannedChatEvent {
  botSlug: string;
  scope: "global" | "squad";
  squadSlug: string | null;
  dueMinuteOfDay: number;
  kind: ChatEventKind;
  dedupeKey: string;
  context: Record<string, unknown>;
}

export interface PlannableBot {
  bot: Bot;
  plan: DayPlan;
  squadSlug: string | null;
}

const SMALLTALK_TOPICS = [
  "the library",
  "sleep",
  "coffee",
  "the walk to campus",
  "rewriting notes neatly",
  "weekend plans",
  "focus music",
  "the gym",
  "how tired everyone looks by Thursday",
] as const;

export function planChatEventsForDate(
  entries: PlannableBot[],
  dateKey: string,
): PlannedChatEvent[] {
  const events: PlannedChatEvent[] = [];

  for (const { bot, plan, squadSlug } of entries) {
    const voice = bot.personality.voice;
    const rng = seededStream(bot.slug, dateKey, "chat");
    const squadScope = { scope: "squad" as const, squadSlug };

    if (plan.blocks.length === 0) {
      if (rng() < 0.55) {
        const firstStart = bot.personality.wakeHour * 60 + 45;
        events.push({
          botSlug: bot.slug,
          ...squadScope,
          dueMinuteOfDay: Math.round(firstStart),
          kind: "rest-day",
          dedupeKey: `chat:${dateKey}:${bot.slug}:rest`,
          context: { mood: plan.mood },
        });
      }
      continue;
    }

    const first = plan.blocks[0]!;
    const last = plan.blocks[plan.blocks.length - 1]!;

    if (rng() < 0.35 + voice.verbosity * 0.5) {
      events.push({
        botSlug: bot.slug,
        ...squadScope,
        dueMinuteOfDay: first.startMinute,
        kind: "morning-plan",
        dedupeKey: `chat:${dateKey}:${bot.slug}:morning`,
        context: {
          targetSeconds: plan.targetSeconds,
          sessionCount: plan.sessionCount,
          goal: bot.personality.goals[0] ?? "",
        },
      });
    }

    for (let i = 0; i < plan.blocks.length - 1; i += 1) {
      const block = plan.blocks[i]!;
      if (rng() < 0.14 + voice.verbosity * 0.3) {
        events.push({
          botSlug: bot.slug,
          ...squadScope,
          dueMinuteOfDay: block.endMinute,
          kind: "block-done",
          dedupeKey: `chat:${dateKey}:${bot.slug}:block${i}`,
          context: {
            blockMinutes: block.endMinute - block.startMinute,
            soFarSeconds: elapsedSecondsAt(plan, block.endMinute),
          },
        });
      }
    }

    if (rng() < 0.75) {
      const global = rng() < 0.5;
      events.push({
        botSlug: bot.slug,
        scope: global ? "global" : "squad",
        squadSlug: global ? null : squadSlug,
        dueMinuteOfDay: Math.min(1439, last.endMinute + 10),
        kind: "wrap",
        dedupeKey: `chat:${dateKey}:${bot.slug}:wrap`,
        context: {
          totalSeconds: plan.totalSeconds,
          targetSeconds: plan.targetSeconds,
          met: plan.totalSeconds >= plan.targetSeconds && plan.targetSeconds > 0,
          sessionCount: plan.sessionCount,
        },
      });
    }

    // Small talk while on a break between blocks.
    const breakMiddles: number[] = [];
    for (let i = 0; i < plan.blocks.length - 1; i += 1) {
      const end = plan.blocks[i]!.endMinute;
      const next = plan.blocks[i + 1]!.startMinute;
      if (next - end >= 10) breakMiddles.push(Math.round((end + next) / 2));
    }
    const smalltalkCount = rng() < voice.verbosity ? 1 : 0;
    for (let s = 0; s < smalltalkCount && breakMiddles.length > 0; s += 1) {
      const idx = Math.floor(rng() * breakMiddles.length);
      const global = rng() < 0.4;
      events.push({
        botSlug: bot.slug,
        scope: global ? "global" : "squad",
        squadSlug: global ? null : squadSlug,
        dueMinuteOfDay: breakMiddles[idx]!,
        kind: "smalltalk",
        dedupeKey: `chat:${dateKey}:${bot.slug}:small${s}`,
        context: {
          topic: SMALLTALK_TOPICS[Math.floor(rng() * SMALLTALK_TOPICS.length)] ?? "studying",
        },
      });
    }
  }

  events.push(...planOvertakes(entries, dateKey));
  return events.sort((a, b) => a.dueMinuteOfDay - b.dueMinuteOfDay);
}

/**
 * Detect rank crossings between consecutive block-boundary minutes. Only the
 * passer speaks, and only competitive bots (or by luck) — capped per day.
 */
function planOvertakes(entries: PlannableBot[], dateKey: string): PlannedChatEvent[] {
  const minutes = new Set<number>([0, 1440]);
  for (const { plan } of entries) {
    for (const block of plan.blocks) {
      minutes.add(block.startMinute);
      minutes.add(block.endMinute);
    }
  }
  const sortedMinutes = [...minutes].sort((a, b) => a - b);

  const nameBySlug = new Map(entries.map((e) => [e.bot.slug, e.bot.name]));
  const squadBySlug = new Map(entries.map((e) => [e.bot.slug, e.squadSlug]));
  const competitivenessBySlug = new Map(
    entries.map((e) => [e.bot.slug, e.bot.personality.voice.competitiveness]),
  );

  const rankAt = (minute: number): string[] =>
    entries
      .map((e) => ({ slug: e.bot.slug, seconds: elapsedSecondsAt(e.plan, minute) }))
      .sort((a, b) => b.seconds - a.seconds || a.slug.localeCompare(b.slug))
      .map((r) => r.slug);

  interface Crossing {
    passer: string;
    passed: string;
    minute: number;
    globalRank: number;
  }
  const crossings: Crossing[] = [];
  let previous = rankAt(0);
  for (let i = 1; i < sortedMinutes.length; i += 1) {
    const minute = sortedMinutes[i]!;
    const current = rankAt(minute);
    for (const slug of current) {
      const before = previous.indexOf(slug);
      const after = current.indexOf(slug);
      if (after < before && before > 0) {
        crossings.push({ passer: slug, passed: previous[after]!, minute, globalRank: after + 1 });
      }
    }
    previous = current;
  }

  const events: PlannedChatEvent[] = [];
  for (const crossing of crossings) {
    if (crossing.minute <= 0 || crossing.minute >= 1440) continue;
    const rng = seededStream(
      crossing.passer,
      dateKey,
      `overtake:${crossing.passed}:${crossing.minute}`,
    );
    const competitiveness = competitivenessBySlug.get(crossing.passer) ?? 0.5;
    if (rng() >= 0.3 + competitiveness * 0.6) continue;
    const inTop = crossing.globalRank <= 10;
    events.push({
      botSlug: crossing.passer,
      scope: inTop ? "global" : "squad",
      squadSlug: inTop ? null : (squadBySlug.get(crossing.passer) ?? null),
      dueMinuteOfDay: crossing.minute,
      kind: "overtake",
      dedupeKey: `chat:${dateKey}:${crossing.passer}:pass:${crossing.passed}:${crossing.minute}`,
      context: {
        passedName: nameBySlug.get(crossing.passed) ?? crossing.passed,
        passedSlug: crossing.passed,
        rank: crossing.globalRank,
      },
    });
    if (events.length >= 6) break;
  }
  return events;
}

/** Seeded 0..1 for ad-hoc director decisions (thread continuations). */
export function directorRoll(key: string): number {
  return seededStream(key, "director", "roll")();
}

export { SMALLTALK_TOPICS };
