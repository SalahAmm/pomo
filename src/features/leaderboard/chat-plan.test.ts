import { describe, expect, it } from "vitest";
import { BOT_ROSTER } from "./bots";
import { planChatEventsForDate, type PlannableBot } from "./chat-plan";
import { generateDayPlan } from "./simulate";

function entriesFor(dateKey: string): PlannableBot[] {
  return BOT_ROSTER.map((bot) => ({
    bot: {
      ...bot,
      id: `id-${bot.slug}`,
      squadId: null,
      avatarStyle: "adventurer",
      avatarSeed: bot.slug,
      createdAt: "",
    },
    plan: generateDayPlan(bot, dateKey),
    squadSlug: bot.squadSlug ?? null,
  }));
}

describe("planChatEventsForDate", () => {
  it("is deterministic and produces unique dedupe keys", () => {
    const entries = entriesFor("2026-03-09");
    const a = planChatEventsForDate(entries, "2026-03-09");
    const b = planChatEventsForDate(entries, "2026-03-09");
    expect(a).toEqual(b);
    const keys = a.map((e) => e.dedupeKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps events inside the day and caps overtakes", () => {
    const events = planChatEventsForDate(entriesFor("2026-03-09"), "2026-03-09");
    expect(events.length).toBeGreaterThan(10);
    expect(events.length).toBeLessThan(260);
    for (const event of events) {
      expect(event.dueMinuteOfDay).toBeGreaterThanOrEqual(0);
      expect(event.dueMinuteOfDay).toBeLessThan(1440);
    }
    expect(events.filter((e) => e.kind === "overtake").length).toBeLessThanOrEqual(6);
  });

  it("emits rest-day events for bots with an empty plan", () => {
    let found = false;
    for (const dateKey of [
      "2026-03-01",
      "2026-03-02",
      "2026-03-03",
      "2026-03-04",
      "2026-03-05",
      "2026-03-06",
    ]) {
      const entries = entriesFor(dateKey);
      const events = planChatEventsForDate(entries, dateKey);
      const rests = events.filter((e) => e.kind === "rest-day");
      for (const rest of rests) {
        found = true;
        expect(rest.scope).toBe("squad");
        const bot = entries.find((e) => e.bot.slug === rest.botSlug);
        expect(bot?.plan.blocks).toHaveLength(0);
      }
      if (found) break;
    }
    expect(found).toBe(true);
  });

  it("morning plans land exactly at the first block start", () => {
    const entries = entriesFor("2026-03-09");
    const events = planChatEventsForDate(entries, "2026-03-09");
    for (const event of events.filter((e) => e.kind === "morning-plan")) {
      const bot = entries.find((e) => e.bot.slug === event.botSlug)!;
      expect(event.dueMinuteOfDay).toBe(bot.plan.blocks[0]?.startMinute);
      expect(event.scope).toBe("squad");
      expect(event.squadSlug).toBe(bot.squadSlug);
    }
  });
});
