import { describe, expect, it } from "vitest";
import { BOT_ROSTER } from "./bots";
import { buildRaceEvents, type RaceEntry } from "./race-events";
import { generateDayPlan } from "./simulate";
import type { DayPlan } from "./types";

function fakeBot(slug: string, name: string) {
  const base = BOT_ROSTER[0]!;
  return {
    ...base,
    id: `id-${slug}`,
    slug,
    name,
    squadId: null,
    avatarStyle: "adventurer",
    avatarSeed: slug,
    createdAt: "",
  };
}

function plan(blocks: DayPlan["blocks"], totalSeconds: number, targetSeconds: number): DayPlan {
  return {
    dateKey: "2026-03-09",
    mood: "normal",
    targetSeconds,
    totalSeconds,
    sessionCount: blocks.length,
    blocks,
  };
}

describe("buildRaceEvents", () => {
  it("detects a pass, a finish, and a rest day", () => {
    const entries: RaceEntry[] = [
      {
        bot: fakeBot("leo", "Leo Kim"),
        plan: plan(
          [
            { startMinute: 540, endMinute: 600 },
            { startMinute: 660, endMinute: 720 },
          ],
          7200,
          7200,
        ),
      },
      {
        bot: fakeBot("mia", "Mia Chen"),
        plan: plan([{ startMinute: 570, endMinute: 690 }], 7200, 7200),
      },
      {
        bot: fakeBot("tom", "Tom Baker"),
        plan: plan([], 0, 0),
      },
    ];
    const events = buildRaceEvents(entries, 1440);
    expect(events.some((e) => e.kind === "pass" && e.text.includes("passed"))).toBe(true);
    expect(events.some((e) => e.kind === "finish" && e.text.includes("target beaten"))).toBe(true);
    expect(events.some((e) => e.kind === "rest" && e.text.includes("resting"))).toBe(true);
    const minutes = events.map((e) => e.minuteOfDay);
    expect(minutes).toEqual([...minutes].sort((a, b) => a - b));
  });

  it("emits nothing at midnight and respects the limit", () => {
    const bot = fakeBot("leo", "Leo Kim");
    const entries = [{ bot, plan: generateDayPlan(bot, "2026-03-09") }];
    expect(buildRaceEvents(entries, 0)).toEqual([]);
    const many = buildRaceEvents(entries, 1440, 2);
    expect(many.length).toBeLessThanOrEqual(2);
  });

  it("is deterministic for the real roster", () => {
    const entries = BOT_ROSTER.slice(0, 8).map((bot) => ({
      bot: {
        ...bot,
        id: `id-${bot.slug}`,
        squadId: null,
        avatarStyle: "adventurer",
        avatarSeed: bot.slug,
        createdAt: "",
      },
      plan: generateDayPlan(bot, "2026-03-09"),
    }));
    expect(buildRaceEvents(entries, 1200)).toEqual(buildRaceEvents(entries, 1200));
  });
});
