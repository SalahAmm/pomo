import { describe, expect, it } from "vitest";
import type { BotMemory } from "@/lib/domain";
import {
  deriveUserStatFacts,
  extractUserFactsFromText,
  memoryDedupeKey,
  rankMemoriesForContext,
} from "./memory";

describe("extractUserFactsFromText", () => {
  it("files exam, study, preference, and name facts", () => {
    const facts = extractUserFactsFromText(
      "Hi, my name is Sam. My exam is on June 12 and I study best in the morning. I've been learning organic chemistry.",
    );
    expect(facts.some((f) => f.body.includes("June 12"))).toBe(true);
    expect(facts.some((f) => f.body.includes("morning"))).toBe(true);
    expect(facts.some((f) => f.body.includes("Sam"))).toBe(true);
    expect(facts.some((f) => f.body.includes("organic chemistry"))).toBe(true);
  });

  it("returns nothing for plain chatter", () => {
    expect(extractUserFactsFromText("nice one, great session today")).toEqual([]);
  });
});

describe("deriveUserStatFacts", () => {
  it("detects dominant study time and streaks", () => {
    const facts = deriveUserStatFacts({
      todaySeconds: 3600,
      avg7Minutes: 90,
      sessionHourBuckets: { morning: 8000, afternoon: 1000, evening: 500, night: 0 },
      currentStreakDays: 9,
    });
    expect(facts.some((f) => f.body.includes("mornings"))).toBe(true);
    expect(facts.some((f) => f.body.includes("9-day"))).toBe(true);
    expect(facts.some((f) => f.body.includes("90 minutes"))).toBe(true);
  });
});

function memory(partial: Partial<BotMemory>): BotMemory {
  return {
    id: partial.id ?? "m1",
    botId: "b1",
    subjectKind: "self",
    subjectKey: "",
    kind: "fact",
    body: partial.body ?? "",
    importance: partial.importance ?? 3,
    dedupeKey: partial.dedupeKey ?? `k-${partial.id ?? "x"}`,
    lastSeenAt: partial.lastSeenAt ?? "2026-01-01T00:00:00.000Z",
    createdAt: partial.createdAt ?? "2026-01-01T00:00:00.000Z",
    updatedAt: partial.updatedAt ?? "2026-01-01T00:00:00.000Z",
  };
}

describe("rankMemoriesForContext", () => {
  it("prefers relevant, important, recent memories", () => {
    const now = new Date("2026-03-10T12:00:00.000Z");
    const relevantOld = memory({
      id: "a",
      body: "The user's anatomy exam is on June 12.",
      importance: 5,
      updatedAt: "2026-01-01T00:00:00.000Z",
    });
    const recentNoise = memory({
      id: "b",
      body: "The library was quiet today.",
      importance: 1,
      updatedAt: "2026-03-09T00:00:00.000Z",
    });
    const ranked = rankMemoriesForContext(
      [recentNoise, relevantOld],
      "when is your anatomy exam?",
      now,
      2,
    );
    expect(ranked[0]?.id).toBe("a");
  });
});

describe("memoryDedupeKey", () => {
  it("is stable for the same fact and differs for different facts", () => {
    const base = {
      botSlug: "maya-chen",
      subjectKind: "user" as const,
      subjectKey: "",
      kind: "exam",
    };
    const a = memoryDedupeKey({ ...base, body: "The user's exam: June 12." });
    const b = memoryDedupeKey({ ...base, body: "the user's   exam: June 12." });
    const c = memoryDedupeKey({ ...base, body: "The user's exam: July 3." });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
