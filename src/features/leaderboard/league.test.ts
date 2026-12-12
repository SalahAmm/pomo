import { describe, expect, it } from "vitest";
import {
  advanceLeagueIndex,
  buildStandings,
  deriveLeaguePath,
  pickRival,
  rankMovement,
  scoreForDay,
  userParSeconds,
  botParSeconds,
  type LeagueCompetitor,
} from "./league";

const competitors: LeagueCompetitor[] = [
  { id: "you", name: "You", parSeconds: 7200 },
  { id: "maya", name: "Maya", parSeconds: 7200 },
  { id: "leo", name: "Leo", parSeconds: 3600 },
];

function secondsMap(rows: Record<string, Record<string, number>>) {
  return (id: string, day: string) => rows[id]?.[day] ?? 0;
}

describe("scoreForDay", () => {
  it("scores 0, 100 at par, and caps at 150", () => {
    expect(scoreForDay(0, 7200)).toBe(0);
    expect(scoreForDay(3600, 7200)).toBe(50);
    expect(scoreForDay(7200, 7200)).toBe(100);
    expect(scoreForDay(10800, 7200)).toBe(150);
    expect(scoreForDay(999999, 7200)).toBe(150);
  });

  it("falls back par for disabled goals and tiny bot means", () => {
    expect(userParSeconds(0)).toBe(120 * 60);
    expect(userParSeconds(60)).toBe(3600);
    expect(botParSeconds(10)).toBe(900);
    expect(botParSeconds(130)).toBe(130 * 60);
  });
});

describe("buildStandings", () => {
  it("sums clamped daily scores and ranks deterministically", () => {
    const standings = buildStandings(
      competitors,
      secondsMap({
        you: { "2026-12-07": 7200, "2026-12-08": 0 },
        maya: { "2026-12-07": 10800, "2026-12-08": 3600 },
        leo: { "2026-12-07": 1800, "2026-12-08": 5400 },
      }),
      "2026-12-07",
      "2026-12-08",
    );
    // maya: 150+50=200, leo: 50+150=200 (tie -> seconds desc: maya 14400 > leo 7200), you: 100
    expect(standings.map((s) => s.id)).toEqual(["maya", "leo", "you"]);
    expect(standings[0]).toMatchObject({ rank: 1, score: 200, seconds: 14400 });
    expect(standings[2]).toMatchObject({ rank: 3, score: 100, dailyScores: [100, 0] });
  });

  it("only counts days from week start through the end date", () => {
    const standings = buildStandings(
      competitors,
      secondsMap({ you: { "2026-12-06": 7200, "2026-12-07": 7200, "2026-12-09": 7200 } }),
      "2026-12-07",
      "2026-12-08",
    );
    const you = standings.find((s) => s.id === "you")!;
    expect(you.score).toBe(100);
    expect(you.dailyScores).toEqual([100, 0]);
  });
});

describe("advanceLeagueIndex", () => {
  it("promotes top two, relegates bottom two, clamps at both ends", () => {
    expect(advanceLeagueIndex(0, 1, 6, 6)).toBe(1);
    expect(advanceLeagueIndex(0, 2, 6, 6)).toBe(1);
    expect(advanceLeagueIndex(2, 3, 6, 6)).toBe(2);
    expect(advanceLeagueIndex(2, 5, 6, 6)).toBe(1);
    expect(advanceLeagueIndex(2, 6, 6, 6)).toBe(1);
    expect(advanceLeagueIndex(5, 1, 6, 6)).toBe(5);
    expect(advanceLeagueIndex(0, 6, 6, 6)).toBe(0);
  });
});

describe("deriveLeaguePath", () => {
  it("walks completed weeks applying promotion and relegation", () => {
    const ranks: Record<string, number> = {
      "2026-11-16": 1,
      "2026-11-23": 6,
      "2026-11-30": 3,
    };
    const result = deriveLeaguePath({
      startWeekStart: "2026-11-16",
      currentWeekStart: "2026-12-07",
      initialTierIndex: 0,
      tierCount: 6,
      fieldSize: 6,
      rankForWeek: (weekStart) => ranks[weekStart] ?? 3,
    });
    expect(result.path.map((s) => s.tierIndex)).toEqual([0, 1, 0]);
    expect(result.currentTierIndex).toBe(0);
    expect(result.previous).toMatchObject({ weekStart: "2026-11-30", tierIndex: 0, yourRank: 3 });
  });

  it("uses per-week field sizes when tier populations vary", () => {
    // Week 1: tiny 3-person field, rank 2 of 3 still promotes.
    // Week 2: full 6-person field, rank 4 of 6 stays (no move).
    const result = deriveLeaguePath({
      startWeekStart: "2026-11-23",
      currentWeekStart: "2026-12-07",
      initialTierIndex: 0,
      tierCount: 6,
      fieldSize: 6,
      fieldSizeForWeek: (weekStart) => (weekStart === "2026-11-23" ? 3 : 6),
      rankForWeek: (weekStart) => (weekStart === "2026-11-23" ? 2 : 4),
    });
    expect(result.path.map((s) => s.tierIndex)).toEqual([0, 1]);
    expect(result.path.map((s) => s.nextTierIndex)).toEqual([1, 1]);
    expect(result.currentTierIndex).toBe(1);
  });

  it("returns no previous step when starting in the current week", () => {
    const result = deriveLeaguePath({
      startWeekStart: "2026-12-07",
      currentWeekStart: "2026-12-07",
      initialTierIndex: 2,
      tierCount: 6,
      fieldSize: 6,
      rankForWeek: () => 1,
    });
    expect(result.currentTierIndex).toBe(2);
    expect(result.previous).toBeNull();
  });
});

describe("pickRival and rankMovement", () => {
  const standings = [
    { id: "maya", rank: 1, score: 300, seconds: 20000, dailyScores: [] },
    { id: "you", rank: 2, score: 250, seconds: 15000, dailyScores: [] },
    { id: "leo", rank: 3, score: 100, seconds: 9000, dailyScores: [] },
  ];

  it("chases the bot above, or defends when leading", () => {
    expect(pickRival(standings)).toMatchObject({ mode: "chase" });
    expect(pickRival(standings)?.standing.id).toBe("maya");
    const youFirst = [
      { ...standings[1], rank: 1 },
      { ...standings[0], rank: 2 },
      { ...standings[2], rank: 3 },
    ];
    expect(pickRival(youFirst)).toMatchObject({ mode: "defend" });
    expect(pickRival(youFirst)?.standing.id).toBe("maya");
    expect(pickRival([standings[1]])).toBeNull();
  });

  it("computes movement against a baseline snapshot", () => {
    const baseline = [
      { id: "you", rank: 3, score: 0, seconds: 0, dailyScores: [] },
      { id: "maya", rank: 1, score: 0, seconds: 0, dailyScores: [] },
      { id: "leo", rank: 2, score: 0, seconds: 0, dailyScores: [] },
    ];
    expect(rankMovement(standings, baseline)).toEqual({ maya: 0, you: 1, leo: -1 });
  });
});
