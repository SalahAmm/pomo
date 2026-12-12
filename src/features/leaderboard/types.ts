import type { Bot, BotDayMood, ChatScope, Squad } from "@/lib/domain";

/** One focused block in a bot's day, as minutes after local midnight. */
export interface StudyBlock {
  startMinute: number;
  endMinute: number;
}

/** A fully generated bot day: today's blocks plus the final totals they sum to. */
export interface DayPlan {
  dateKey: string;
  mood: BotDayMood;
  targetSeconds: number;
  totalSeconds: number;
  sessionCount: number;
  blocks: StudyBlock[];
}

export interface BotHistoryDay {
  dateKey: string;
  totalSeconds: number;
  sessionCount: number;
  mood: BotDayMood;
  /** Rank among all bots that day (1 = most minutes); null for today (live). */
  rank: number | null;
}

export interface BotProfileSummary {
  isFriend: boolean;
  goalsTop: string[];
  memoriesTop: string[];
  affinityToUser: number;
  familiarityWithUser: number;
  avg7Seconds: number;
  avg30Seconds: number;
  avg90Seconds: number;
  bestDaySeconds: number;
  bestDayKey: string | null;
  total90Seconds: number;
  streakDays: number;
  /** A day counts toward the streak/consistency at or above this many seconds. */
  countedThresholdSeconds: number;
  /** Share of the last 30 completed days at/above the counted threshold (0–1). */
  consistencyRate: number;
  /** Last 14 days including today (today's entry is live-to-now on the server snapshot). */
  last14: BotHistoryDay[];
  /** Most recent 7 completed days, newest first. */
  recent: BotHistoryDay[];
}

export interface LeaderboardEntry {
  bot: Bot;
  plan: DayPlan;
  profile: BotProfileSummary;
}

export interface YourTimerLive {
  mode: string;
  status: string;
  accumulatedSeconds: number;
  startedAt: string | null;
  /** Only count the in-progress session live if it started today (local date). */
  countsToday: boolean;
}

export interface LeaderboardData {
  enabled: true;
  today: string;
  timeZone: string;
  serverNow: string;
  entries: LeaderboardEntry[];
  yourCompletedSeconds: number;
  yourSessionCount: number;
  yourTimer: YourTimerLive;
}

export type LeaderboardResult = LeaderboardDataWithChat | { enabled: false };

export interface ChatMessageView {
  id: string;
  scope: ChatScope;
  squadSlug: string | null;
  dmBotSlug: string | null;
  /** Null for the user's own messages. */
  botSlug: string | null;
  senderName: string;
  senderColor: string;
  body: string;
  kind: "message" | "system";
  replyToId: string | null;
  createdAt: string;
}

export interface LeaderboardDataWithChat extends LeaderboardData {
  squads: Squad[];
  homeSquadSlug: string;
  globalChat: ChatMessageView[];
}

export interface GroupData {
  enabled: true;
  squad: Squad;
  isHomeSquad: boolean;
  isUnlocked: boolean;
  userLifetimeHours: number;
  today: string;
  timeZone: string;
  serverNow: string;
  entries: LeaderboardEntry[];
  yourCompletedSeconds: number;
  yourSessionCount: number;
  yourTimer: YourTimerLive;
  chat: ChatMessageView[];
}

export type GroupResult = GroupData | { enabled: false } | { notFound: true };

export interface FriendView {
  bot: Bot;
  lastMessageBody: string | null;
  lastMessageAt: string | null;
}

export interface GroupsData {
  enabled: true;
  today: string;
  timeZone: string;
  serverNow: string;
  squads: Squad[];
  yourLifetimeHours: number;
  yourGroupSlug: string;
  nextTier: { slug: string; name: string; requiredHours: number; hoursToGo: number } | null;
  entries: LeaderboardEntry[];
  friends: FriendView[];
  dmInitialBySlug: Record<string, ChatMessageView[]>;
  yourCompletedSeconds: number;
  yourSessionCount: number;
  yourTimer: YourTimerLive;
}

export type GroupsResult = GroupsData | { enabled: false };
