import { describe, expect, it } from "vitest";
import type { BotDayStat } from "@/lib/domain";
import { BOT_ROSTER } from "./bots";
import { countedThresholdSeconds, summarizeBot } from "./profile";

const solid = BOT_ROSTER.find((b) => b.personality.archetype === "solid");
if (!solid) throw new Error("no solid bot");
const personality = solid.personality;
const BOT_ID = "bot_test";

function day(dateKey: string, totalSeconds: number): BotDayStat {
  return {
    botId: BOT_ID,
    dateKey,
    totalSeconds,
    sessionCount: totalSeconds > 0 ? 2 : 0,
    targetSeconds: totalSeconds,
    mood: totalSeconds === 0 ? "rest" : "normal",
  };
}

describe("summarizeBot", () => {
  // Counted days use 8100s = 2h15m, the threshold for a 270m-mean solid bot.
  const totals: Record<string, number> = {
    "2026-01-01": 1800,
    "2026-01-02": 3600,
    "2026-01-03": 8100,
    "2026-01-04": 8100,
    "2026-01-05": 0,
    "2026-01-06": 8100,
    "2026-01-07": 8100,
    "2026-01-08": 8100,
    "2026-01-09": 3600,
    "2026-01-10": 8100,
  };
  const days = Object.entries(totals).map(([k, v]) => day(k, v));
  const threshold = countedThresholdSeconds(personality);

  it("threshold is half the usual day, at least 30 minutes", () => {
    expect(threshold).toBe(Math.max(1800, Math.round(personality.baseMeanMinutes * 0.5) * 60));
  });

  it("aggregates averages, best day, consistency and streak", () => {
    const summary = summarizeBot({
      days,
      todayKey: "2026-01-11",
      todayLiveSeconds: threshold,
      personality,
      botId: BOT_ID,
      ranksByDate: new Map([["2026-01-10|" + BOT_ID, 3]]),
    });

    // Last 7 completed days: 8100+0+8100+8100+8100+3600+8100 = 44100.
    expect(summary.avg7Seconds).toBe(Math.round(44100 / 7));
    expect(summary.daysRecorded).toBe(10);
    // Calendar week (Mon Jan 5 – Sun Jan 11): Jan 5..10 sum to 36000, plus today live.
    expect(summary.weekSeconds).toBe(36000 + threshold);
    expect(summary.todayLiveSeconds).toBe(threshold);
    expect(summary.bestDaySeconds).toBe(8100);
    expect(summary.bestDayKey).toBe("2026-01-03");
    // 6 of 10 completed days reached the counted threshold.
    expect(summary.consistencyRate).toBeCloseTo(0.6);
    // Jan 10 counted, Jan 9 did not → streak 1, plus today counted → 2.
    expect(summary.streakDays).toBe(2);
    expect(summary.recent[0]?.dateKey).toBe("2026-01-10");
    expect(summary.recent[0]?.rank).toBe(3);
    expect(summary.insights[0]).toBe("Best on Tuesdays");
  });

  it("today not counted does not extend the streak, and today shows live seconds", () => {
    const summary = summarizeBot({
      days,
      todayKey: "2026-01-11",
      todayLiveSeconds: 600,
      personality,
      botId: BOT_ID,
    });
    expect(summary.streakDays).toBe(1);
    expect(summary.last14).toHaveLength(14);
    const todayEntry = summary.last14[summary.last14.length - 1];
    expect(todayEntry?.dateKey).toBe("2026-01-11");
    expect(todayEntry?.totalSeconds).toBe(600);
    expect(todayEntry?.rank).toBeNull();
  });

  it("handles a bot with no history", () => {
    const summary = summarizeBot({
      days: [],
      todayKey: "2026-01-11",
      todayLiveSeconds: 0,
      personality,
      botId: BOT_ID,
    });
    expect(summary.avg7Seconds).toBe(0);
    expect(summary.bestDayKey).toBeNull();
    expect(summary.streakDays).toBe(0);
    expect(summary.last14.every((d) => d.totalSeconds === 0)).toBe(true);
  });
});
