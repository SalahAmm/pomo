import { addDaysToKey } from "@/lib/dates";
import { clamp } from "@/lib/format";
import type { SquadDefinition } from "@/lib/domain";

/**
 * Weekly league: you + the five bots of a lifetime tier race on points
 * scored as a percentage of par. The user's par is their daily goal
 * (120 min when the goal is disabled); a bot's par is its archetype's
 * base mean, so every competitor's typical day scores ~100 and a
 * 150%-of-par day caps at 150. All derivations are pure functions of
 * recorded seconds — no stored counters, matching the streak model.
 */

export const LEAGUE_YOU_ID = "you";
export const SCORE_PER_DAY_CAP = 150;
export const PROMOTE_TOP = 2;
export const RELEGATE_BOTTOM = 2;
/** Bound the promotion-history walk so a long history stays cheap. */
export const MAX_LEAGUE_WALK_WEEKS = 8;

export interface LeagueCompetitor {
  id: string;
  name: string;
  color?: string;
  /** Seconds that score 100 points in one day. */
  parSeconds: number;
}

export interface LeagueStanding {
  id: string;
  rank: number;
  score: number;
  seconds: number;
  /** Daily scores from the week start through the requested end date. */
  dailyScores: number[];
}

export function scoreForDay(seconds: number, parSeconds: number): number {
  const par = Math.max(60, parSeconds);
  return Math.round(clamp(seconds / par, 0, SCORE_PER_DAY_CAP / 100) * 100);
}

export function userParSeconds(dailyGoalMinutes: number): number {
  return (dailyGoalMinutes > 0 ? dailyGoalMinutes : 120) * 60;
}

export function botParSeconds(baseMeanMinutes: number): number {
  return Math.max(900, baseMeanMinutes * 60);
}

/** Tiers ascending by required hours (Bronze first, Legend Club last). */
export function tiersAscending(defs: readonly SquadDefinition[]): SquadDefinition[] {
  return [...defs].sort((a, b) => a.requiredHours - b.requiredHours);
}

export function buildStandings(
  competitors: LeagueCompetitor[],
  secondsFor: (competitorId: string, dateKey: string) => number,
  weekStart: string,
  throughDateKey: string,
): LeagueStanding[] {
  const days: string[] = [];
  for (let day = weekStart; day <= throughDateKey; day = addDaysToKey(day, 1)) {
    days.push(day);
    if (days.length > 7) break;
  }
  const rows = competitors.map((competitor) => {
    let score = 0;
    let seconds = 0;
    const dailyScores = days.map((day) => {
      const daySeconds = Math.max(0, secondsFor(competitor.id, day));
      seconds += daySeconds;
      const dayScore = scoreForDay(daySeconds, competitor.parSeconds);
      score += dayScore;
      return dayScore;
    });
    return { id: competitor.id, score, seconds, dailyScores };
  });
  rows.sort((a, b) => b.score - a.score || b.seconds - a.seconds || a.id.localeCompare(b.id));
  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

export function yourRank(standings: LeagueStanding[]): number {
  return standings.find((s) => s.id === LEAGUE_YOU_ID)?.rank ?? standings.length;
}

/** Top {@link PROMOTE_TOP} ranks go up, bottom {@link RELEGATE_BOTTOM} go down; clamped at both ends. */
export function advanceLeagueIndex(
  tierIndex: number,
  rank: number,
  fieldSize: number,
  tierCount: number,
): number {
  if (rank <= PROMOTE_TOP) return Math.min(tierCount - 1, tierIndex + 1);
  if (rank >= fieldSize - RELEGATE_BOTTOM + 1) return Math.max(0, tierIndex - 1);
  return tierIndex;
}

export interface LeaguePathStep {
  weekStart: string;
  tierIndex: number;
  yourRank: number;
  nextTierIndex: number;
}

export function deriveLeaguePath(args: {
  startWeekStart: string;
  currentWeekStart: string;
  initialTierIndex: number;
  tierCount: number;
  fieldSize: number;
  /** Per-week field size override (tier populations vary as bots accumulate). */
  fieldSizeForWeek?: (weekStart: string, tierIndex: number) => number;
  rankForWeek: (weekStart: string, tierIndex: number) => number;
}): { currentTierIndex: number; previous: LeaguePathStep | null; path: LeaguePathStep[] } {
  const path: LeaguePathStep[] = [];
  let tierIndex = args.initialTierIndex;
  let weekStart = args.startWeekStart;
  let guard = 0;
  while (weekStart < args.currentWeekStart && guard < MAX_LEAGUE_WALK_WEEKS + 4) {
    guard += 1;
    const rank = args.rankForWeek(weekStart, tierIndex);
    const fieldSize = args.fieldSizeForWeek?.(weekStart, tierIndex) ?? args.fieldSize;
    const nextTierIndex = advanceLeagueIndex(tierIndex, rank, fieldSize, args.tierCount);
    path.push({ weekStart, tierIndex, yourRank: rank, nextTierIndex });
    tierIndex = nextTierIndex;
    weekStart = addDaysToKey(weekStart, 7);
  }
  return {
    currentTierIndex: tierIndex,
    previous: path.length > 0 ? path[path.length - 1]! : null,
    path,
  };
}

export type RivalMode = "chase" | "defend";

export function pickRival(
  standings: LeagueStanding[],
): { standing: LeagueStanding; mode: RivalMode } | null {
  if (standings.length < 2) return null;
  const rank = yourRank(standings);
  if (rank > 1) {
    const above = standings[rank - 2];
    return above ? { standing: above, mode: "chase" } : null;
  }
  const below = standings[1];
  return below ? { standing: below, mode: "defend" } : null;
}

/** Rank delta vs another snapshot: positive means places gained (moved up). */
export function rankMovement(
  current: LeagueStanding[],
  baseline: LeagueStanding[],
): Record<string, number> {
  const baselineRank = new Map(baseline.map((s) => [s.id, s.rank]));
  const movement: Record<string, number> = {};
  for (const standing of current) {
    const before = baselineRank.get(standing.id);
    movement[standing.id] = before === undefined ? 0 : before - standing.rank;
  }
  return movement;
}
