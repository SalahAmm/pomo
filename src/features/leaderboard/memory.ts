import type { BotMemory, BotMemorySubject } from "@/lib/domain";
import { hashString } from "./simulate";

/**
 * Lifetime memory helpers. Memories are never pruned by age — they are
 * scored at retrieval time (recency + importance + relevance) and the raw
 * timeline stays intact from install until the user deliberately resets.
 */

export function memoryDedupeKey(input: {
  botSlug: string;
  subjectKind: BotMemorySubject;
  subjectKey: string;
  kind: string;
  body: string;
}): string {
  const normalized = input.body.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 160);
  const hash = hashString(
    `${input.botSlug}|${input.subjectKind}|${input.subjectKey}|${input.kind}|${normalized}`,
  );
  return `mem:${input.botSlug}:${Math.abs(hash).toString(36)}`;
}

export interface MemoryCandidate {
  subjectKind: BotMemorySubject;
  subjectKey: string;
  kind: string;
  body: string;
  importance: number;
}

const EXAM_PATTERNS: RegExp[] = [
  /(?:my|the|an?)\s+(?:big\s+)?exam is (?:on|in|around|next|this)?\s*([^\n.,]{3,48})/i,
  /(?:i have|i've got) an? exam (?:on|in)\s+([^\n.,]{3,48})/i,
];

const LEARN_PATTERNS: RegExp[] = [
  /(?:i(?:'m| am) (?:studying|learning)|studying|learning)\s+([^\n.,]{3,48})/i,
  /my (?:subject|major|course) is ([^\n.,]{3,48})/i,
];

const TIME_PATTERNS: { re: RegExp; label: string }[] = [
  { re: /\b(morning|early)\b/i, label: "studying in the morning" },
  { re: /\b(evening)s?\b/i, label: "studying in the evening" },
  { re: /\b(night|late)s?\b/i, label: "studying late at night" },
  { re: /\bafternoon\b/i, label: "studying in the afternoon" },
];

/** Rule-based facts the app can file about the user from what they type. */
export function extractUserFactsFromText(text: string): MemoryCandidate[] {
  const facts: MemoryCandidate[] = [];
  const push = (kind: string, body: string, importance: number) =>
    facts.push({ subjectKind: "user", subjectKey: "", kind, body, importance });

  for (const re of EXAM_PATTERNS) {
    const match = text.match(re);
    const when = match?.[1]?.trim().replace(/\s+/g, " ");
    if (when) {
      push("exam", `The user's exam: ${when}.`, 5);
      break;
    }
  }
  for (const re of LEARN_PATTERNS) {
    const match = text.match(re);
    const topic = match?.[1]?.trim().replace(/\s+/g, " ");
    if (topic) {
      push("study", `The user is studying ${topic}.`, 4);
      break;
    }
  }
  if (/\bi (?:study|prefer to study|usually study|work best)\b/i.test(text)) {
    for (const { re, label } of TIME_PATTERNS) {
      if (re.test(text)) {
        push("preference", `The user prefers ${label}.`, 4);
        break;
      }
    }
  }
  const nameMatch = text.match(/my name is ([A-Za-zÀ-ÿ -]{2,30})/i);
  const name = nameMatch?.[1]?.trim();
  if (name) {
    push("identity", `The user's name is ${name}.`, 5);
  }
  if (/\b(stressed|anxious|overwhelmed|burned out)\b/i.test(text)) {
    push("state", "The user has felt stressed about studying at times.", 3);
  }
  return facts;
}

export interface UserStatFactsInput {
  todaySeconds: number;
  avg7Minutes: number;
  sessionHourBuckets: { morning: number; afternoon: number; evening: number; night: number };
  currentStreakDays: number;
}

/** Facts derived from the user's own stats (no chat text involved). */
export function deriveUserStatFacts(input: UserStatFactsInput): MemoryCandidate[] {
  const facts: MemoryCandidate[] = [];
  const push = (kind: string, body: string, importance: number) =>
    facts.push({ subjectKind: "user", subjectKey: "", kind, body, importance });

  const buckets = input.sessionHourBuckets;
  const entries = Object.entries(buckets) as [keyof typeof buckets, number][];
  const total = entries.reduce((sum, [, v]) => sum + v, 0);
  if (total > 0) {
    const [topLabel, topValue] = entries.sort((a, b) => b[1] - a[1])[0]!;
    if (topValue / total >= 0.45) {
      const phrase =
        topLabel === "morning"
          ? "mornings"
          : topLabel === "afternoon"
            ? "afternoons"
            : topLabel === "evening"
              ? "evenings"
              : "late nights";
      push("preference", `The user usually studies in the ${phrase}.`, 3);
    }
  }
  if (input.currentStreakDays >= 3) {
    push(
      "streak",
      `The user is on a ${input.currentStreakDays}-day study streak.`,
      input.currentStreakDays >= 7 ? 4 : 3,
    );
  }
  if (input.avg7Minutes >= 30) {
    push(
      "habit",
      `The user averages about ${Math.round(input.avg7Minutes)} minutes of study a day this week.`,
      3,
    );
  }
  return facts;
}

/**
 * Rank memories for a prompt context: recency decay (30-day half-life feel),
 * importance, and simple keyword overlap with the current text. Lifetime
 * rows are never deleted — this only chooses what fits in context now.
 */
export function rankMemoriesForContext(
  memories: BotMemory[],
  queryText: string,
  now: Date,
  limit = 8,
): BotMemory[] {
  const queryTokens = new Set(
    queryText
      .toLowerCase()
      .split(/[^a-zà-ÿ0-9]+/)
      .filter((t) => t.length > 2),
  );
  const scored = memories.map((memory) => {
    const ageDays = Math.max(
      0,
      (now.getTime() - new Date(memory.updatedAt).getTime()) / 86_400_000,
    );
    const recency = Math.exp(-ageDays / 45);
    const bodyTokens = memory.body.toLowerCase().split(/[^a-zà-ÿ0-9]+/);
    const overlap = bodyTokens.filter((t) => queryTokens.has(t)).length;
    const score = recency * 2 + memory.importance * 0.6 + overlap * 0.8;
    return { memory, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.memory);
}

/** How a chat interaction shifts a relationship's affinity score. */
export function relationshipDelta(input: {
  kind: string;
  otherIsUser: boolean;
  messageIsEncouragement?: boolean;
}): number {
  if (input.otherIsUser) {
    return input.messageIsEncouragement ? 2 : 1;
  }
  switch (input.kind) {
    case "overtake":
      return -2;
    case "wrap":
    case "morning-plan":
      return 1;
    default:
      return 1;
  }
}
