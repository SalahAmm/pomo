import { describe, expect, it } from "vitest";
import type { BotArchetype } from "@/lib/domain";
import { eachDayKey } from "@/lib/dates";
import { BOT_ROSTER, tierForLifetimeHours } from "./bots";
import {
  MAX_BOT_DAY_SECONDS,
  buildMissingDayStats,
  buildPlanContext,
  elapsedSecondsAt,
  formatMinuteOfDay,
  generateBasePlan,
  generateDayPlan,
  liveMinutesInZone,
  statusAt,
} from "./simulate";
import type { DayPlan } from "./types";

function firstOfArchetype(archetype: BotArchetype) {
  const bot = BOT_ROSTER.find((b) => b.personality.archetype === archetype);
  if (!bot) throw new Error(`no ${archetype} bot in roster`);
  return bot;
}

describe("generateDayPlan", () => {
  it("is deterministic for the same bot and date", () => {
    const bot = firstOfArchetype("solid");
    const a = generateDayPlan(bot, "2026-03-09");
    const b = generateDayPlan(bot, "2026-03-09");
    expect(a).toEqual(b);
  });

  it("varies across days for the same bot", () => {
    const bot = firstOfArchetype("solid");
    const totals = new Set(
      eachDayKey("2026-03-01", "2026-03-28").map((d) => generateDayPlan(bot, d).totalSeconds),
    );
    expect(totals.size).toBeGreaterThan(3);
  });

  it("never exceeds 12 hours and keeps blocks inside the waking window", () => {
    const dates = eachDayKey("2026-01-05", "2026-02-01");
    for (const bot of BOT_ROSTER) {
      const p = bot.personality;
      for (const dateKey of dates) {
        const plan = generateDayPlan(bot, dateKey);
        expect(plan.totalSeconds).toBeLessThanOrEqual(MAX_BOT_DAY_SECONDS);
        const blockMinutes = plan.blocks.reduce((s, b) => s + (b.endMinute - b.startMinute), 0);
        expect(plan.totalSeconds).toBe(blockMinutes * 60);
        expect(plan.sessionCount).toBe(plan.blocks.length);
        let previousEnd = -1;
        for (const block of plan.blocks) {
          expect(block.startMinute).toBeGreaterThanOrEqual(Math.round(p.wakeHour * 60));
          expect(block.endMinute).toBeLessThanOrEqual(Math.round(p.sleepHour * 60));
          expect(block.startMinute).toBeGreaterThan(previousEnd);
          expect(block.endMinute).toBeGreaterThan(block.startMinute);
          previousEnd = block.endMinute;
        }
      }
    }
  });

  it("archetype averages over a year land near their intended means", () => {
    const dates = eachDayKey("2025-01-06", "2025-12-29");
    const expectedMinutes: Record<BotArchetype, [number, number]> = {
      grinder: [420, 620],
      strong: [280, 470],
      solid: [170, 320],
      casual: [70, 200],
      light: [20, 95],
      erratic: [50, 320],
    };
    for (const archetype of Object.keys(expectedMinutes) as BotArchetype[]) {
      const bot = firstOfArchetype(archetype);
      const avgMinutes =
        dates.reduce((sum, d) => sum + generateDayPlan(bot, d).totalSeconds, 0) / dates.length / 60;
      const [min, max] = expectedMinutes[archetype];
      expect(avgMinutes, archetype).toBeGreaterThanOrEqual(min);
      expect(avgMinutes, archetype).toBeLessThanOrEqual(max);
    }
  });
});

describe("adaptive planning (bounded lookback)", () => {
  it("stays deterministic with a shared context", () => {
    const bot = firstOfArchetype("strong");
    const ctxA = buildPlanContext([bot]);
    const ctxB = buildPlanContext([bot]);
    expect(generateDayPlan(bot, "2026-03-09", ctxA)).toEqual(
      generateDayPlan(bot, "2026-03-09", ctxB),
    );
  });

  it("adaptation changes at least some days vs the base plan, within bounds", () => {
    const bots = BOT_ROSTER.slice(0, 6);
    const ctx = buildPlanContext(bots);
    let differences = 0;
    for (const bot of bots) {
      for (const dateKey of eachDayKey("2026-01-05", "2026-03-01")) {
        const adapted = generateDayPlan(bot, dateKey, ctx);
        const base = generateBasePlan(bot, dateKey);
        expect(adapted.totalSeconds).toBeLessThanOrEqual(MAX_BOT_DAY_SECONDS);
        if (adapted.totalSeconds !== base.totalSeconds || adapted.mood !== base.mood) {
          differences += 1;
        }
      }
    }
    expect(differences).toBeGreaterThan(10);
  });
});

describe("tier boundaries", () => {
  it("assigns the highest tier whose requirement is met", () => {
    expect(tierForLifetimeHours(0).slug).toBe("bronze");
    expect(tierForLifetimeHours(19).slug).toBe("bronze");
    expect(tierForLifetimeHours(20).slug).toBe("silver");
    expect(tierForLifetimeHours(49).slug).toBe("silver");
    expect(tierForLifetimeHours(50).slug).toBe("gold");
    expect(tierForLifetimeHours(100).slug).toBe("platinum");
    expect(tierForLifetimeHours(179).slug).toBe("platinum");
    expect(tierForLifetimeHours(180).slug).toBe("diamond");
    expect(tierForLifetimeHours(299).slug).toBe("diamond");
    expect(tierForLifetimeHours(300).slug).toBe("legend-club");
    expect(tierForLifetimeHours(10000).slug).toBe("legend-club");
  });

  it("every roster bot starts at zero recorded lifetime in bronze", () => {
    // Lifetime is recorded bot days only — no seeded baseline — so the
    // roster seeds at 0h and tiers fill dynamically as days accumulate.
    for (const bot of BOT_ROSTER) {
      expect(bot.lifetimeHours).toBe(0);
      expect(bot.squadSlug).toBe("bronze");
      expect(tierForLifetimeHours(bot.lifetimeHours).slug).toBe(bot.squadSlug);
    }
  });
});

describe("liveMinutesInZone DST", () => {
  it("handles spring-forward in America/New_York", () => {
    // 2026-03-08 07:30Z is 03:30 EDT (02:00 jumped to 03:00).
    expect(
      Math.round(liveMinutesInZone(new Date("2026-03-08T07:30:00Z"), "America/New_York")),
    ).toBe(210);
  });

  it("handles fall-back ambiguous hour", () => {
    // 2026-11-01 06:30Z is the second 01:30 (EST).
    expect(
      Math.round(liveMinutesInZone(new Date("2026-11-01T06:30:00Z"), "America/New_York")),
    ).toBe(90);
  });
});

describe("adaptive bounds over a season", () => {
  it("adapted plans stay inside waking windows and the 12h cap", () => {
    const ctx = buildPlanContext(BOT_ROSTER);
    for (const bot of BOT_ROSTER) {
      for (const dateKey of eachDayKey("2026-02-02", "2026-03-15")) {
        const plan = generateDayPlan(bot, dateKey, ctx);
        expect(plan.totalSeconds).toBeLessThanOrEqual(MAX_BOT_DAY_SECONDS);
        for (const block of plan.blocks) {
          expect(block.startMinute).toBeGreaterThanOrEqual(
            Math.round(bot.personality.wakeHour * 60),
          );
          expect(block.endMinute).toBeLessThanOrEqual(Math.round(bot.personality.sleepHour * 60));
        }
      }
    }
  });

  it("replays a month identically from a fresh context", () => {
    const run = () => {
      const ctx = buildPlanContext(BOT_ROSTER);
      return eachDayKey("2026-02-02", "2026-03-01").map((dateKey) =>
        BOT_ROSTER.map((bot) => generateDayPlan(bot, dateKey, ctx).totalSeconds),
      );
    };
    expect(run()).toEqual(run());
  });
});

describe("elapsedSecondsAt / statusAt", () => {
  const plan: DayPlan = {
    dateKey: "2026-03-09",
    mood: "normal",
    targetSeconds: 3600,
    totalSeconds: 3600,
    sessionCount: 2,
    blocks: [
      { startMinute: 540, endMinute: 570 },
      { startMinute: 600, endMinute: 630 },
    ],
  };

  it("accumulates only elapsed block time and is monotonic", () => {
    expect(elapsedSecondsAt(plan, 0)).toBe(0);
    expect(elapsedSecondsAt(plan, 540)).toBe(0);
    expect(elapsedSecondsAt(plan, 555)).toBe(900);
    expect(elapsedSecondsAt(plan, 585)).toBe(1800);
    expect(elapsedSecondsAt(plan, 1440)).toBe(3600);

    let previous = 0;
    for (let minute = 0; minute <= 1440; minute += 37) {
      const value = elapsedSecondsAt(plan, minute);
      expect(value).toBeGreaterThanOrEqual(previous);
      expect(value).toBeLessThanOrEqual(plan.totalSeconds);
      previous = value;
    }
  });

  it("reports before / focusing / break / done", () => {
    expect(statusAt(plan, 500)).toEqual({ kind: "before", nextStartMinute: 540 });
    expect(statusAt(plan, 545)).toEqual({ kind: "focusing", endsAtMinute: 570 });
    expect(statusAt(plan, 585)).toEqual({ kind: "break", nextStartMinute: 600 });
    expect(statusAt(plan, 700)).toEqual({ kind: "done" });
    expect(statusAt({ ...plan, blocks: [], totalSeconds: 0 }, 700)).toEqual({ kind: "rest-day" });
  });

  it("formats minutes of day", () => {
    expect(formatMinuteOfDay(0)).toBe("00:00");
    expect(formatMinuteOfDay(545)).toBe("09:05");
    expect(formatMinuteOfDay(1440)).toBe("24:00");
  });
});

describe("buildMissingDayStats", () => {
  it("only builds rows that are not already stored", () => {
    const [a, b] = BOT_ROSTER.slice(0, 2);
    if (!a || !b) throw new Error("roster too small");
    const bots = [
      { ...a, id: "bot_a" },
      { ...b, id: "bot_b" },
    ];
    const existing = new Set(["bot_a|2026-03-02"]);
    const rows = buildMissingDayStats(bots, "2026-03-01", "2026-03-03", existing);
    expect(rows).toHaveLength(5);
    expect(rows.some((r) => r.botId === "bot_a" && r.dateKey === "2026-03-02")).toBe(false);
    const sample = rows.find((r) => r.botId === "bot_b" && r.dateKey === "2026-03-03");
    expect(sample?.totalSeconds).toBe(
      generateDayPlan(b, "2026-03-03", buildPlanContext(bots)).totalSeconds,
    );
    for (const row of rows) {
      expect(row.totalSeconds).toBeLessThanOrEqual(MAX_BOT_DAY_SECONDS);
    }
  });
});
