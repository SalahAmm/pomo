import type { Bot } from "@/lib/domain";
import { formatSecondsAsMinutes } from "@/lib/format";
import { elapsedSecondsAt, formatMinuteOfDay } from "./simulate";
import type { DayPlan } from "./types";

/**
 * Pure derivation of today's race moments from the bots' day plans: ranks
 * crossed, targets finished, rest days. No storage — recomputed from plans
 * on the client as time passes, so the ticker is always consistent with
 * the board it sits above.
 */

export interface RaceEvent {
  minuteOfDay: number;
  kind: "pass" | "finish" | "rest";
  text: string;
}

export interface RaceEntry {
  bot: Bot;
  plan: DayPlan;
}

function firstName(bot: Bot): string {
  return bot.name.split(" ")[0] ?? bot.name;
}

export function buildRaceEvents(entries: RaceEntry[], minuteOfDay: number, limit = 6): RaceEvent[] {
  if (entries.length === 0 || minuteOfDay <= 0) {
    return [];
  }
  const events: RaceEvent[] = [];

  for (const { bot, plan } of entries) {
    if (plan.blocks.length === 0) {
      const at = Math.round(bot.personality.wakeHour * 60) + 30;
      if (at <= minuteOfDay) {
        events.push({ minuteOfDay: at, kind: "rest", text: `${firstName(bot)} is resting today` });
      }
      continue;
    }
    const last = plan.blocks[plan.blocks.length - 1]!;
    if (last.endMinute <= minuteOfDay) {
      const met = plan.totalSeconds >= plan.targetSeconds && plan.targetSeconds > 0;
      events.push({
        minuteOfDay: last.endMinute,
        kind: "finish",
        text: met
          ? `${firstName(bot)} finished for today — ${formatSecondsAsMinutes(plan.totalSeconds)}, target beaten`
          : `${firstName(bot)} finished for today at ${formatSecondsAsMinutes(plan.totalSeconds)}`,
      });
    }
  }

  // Rank crossings between consecutive block-boundary minutes up to now.
  const boundarySet = new Set<number>([0]);
  for (const { plan } of entries) {
    for (const block of plan.blocks) {
      if (block.startMinute <= minuteOfDay) boundarySet.add(block.startMinute);
      if (block.endMinute <= minuteOfDay) boundarySet.add(block.endMinute);
    }
  }
  const boundaries = [...boundarySet].sort((a, b) => a - b);
  const rankAt = (minute: number): string[] =>
    entries
      .map((e) => ({ slug: e.bot.slug, seconds: elapsedSecondsAt(e.plan, minute) }))
      .sort((a, b) => b.seconds - a.seconds || a.slug.localeCompare(b.slug))
      .map((r) => r.slug);
  const nameBySlug = new Map(entries.map((e) => [e.bot.slug, firstName(e.bot)]));

  let previous = rankAt(0);
  for (let i = 1; i < boundaries.length; i += 1) {
    const minute = boundaries[i]!;
    if (minute <= 0) continue;
    const current = rankAt(minute);
    for (const slug of current) {
      const before = previous.indexOf(slug);
      const after = current.indexOf(slug);
      if (after >= 0 && after < before && before > 0) {
        const passedSlug = previous[after]!;
        events.push({
          minuteOfDay: minute,
          kind: "pass",
          text: `${nameBySlug.get(slug) ?? slug} passed ${nameBySlug.get(passedSlug) ?? passedSlug}`,
        });
      }
    }
    previous = current;
  }

  return events
    .sort((a, b) => b.minuteOfDay - a.minuteOfDay)
    .slice(0, limit)
    .sort((a, b) => a.minuteOfDay - b.minuteOfDay);
}

export function formatRaceEventTime(minuteOfDay: number): string {
  return formatMinuteOfDay(minuteOfDay);
}
