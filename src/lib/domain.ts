export const TIMER_MODES = ["focus", "shortBreak", "longBreak"] as const;
export type TimerMode = (typeof TIMER_MODES)[number];

export const TIMER_STATUSES = ["idle", "running", "paused", "finished"] as const;
export type TimerStatus = (typeof TIMER_STATUSES)[number];

export const SESSION_STATUSES = ["completed", "abandoned", "skipped"] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

export const RANGE_PRESETS = ["today", "week", "month", "all"] as const;
export type RangePreset = (typeof RANGE_PRESETS)[number];

export const STATS_PERIODS = ["day", "week", "month", "all"] as const;
export type StatsPeriod = (typeof STATS_PERIODS)[number];

export const STATS_VIEWS = ["overview", "trends", "planning"] as const;
export type StatsView = (typeof STATS_VIEWS)[number];

export const LEGACY_RANGE_TO_PERIOD: Record<RangePreset, StatsPeriod> = {
  today: "day",
  week: "week",
  month: "month",
  all: "all",
};

export const VIEWS = ["today", "upcoming", "all", "completed"] as const;
export type TaskView = (typeof VIEWS)[number];

export const SOUND_IDS = ["chime", "bell", "digital", "woodblock", "bowl"] as const;
export type SoundId = (typeof SOUND_IDS)[number];

export const AMBIENT_IDS = ["gentleRain", "storm", "fireplace", "campfire", "rainFire"] as const;
export type AmbientId = (typeof AMBIENT_IDS)[number];
export type AmbientPreset = AmbientId | "none";

export const AMBIENT_LABELS: Record<AmbientPreset, string> = {
  none: "None",
  gentleRain: "Gentle rain",
  storm: "Heavy rain",
  fireplace: "Fireplace",
  campfire: "Campfire",
  rainFire: "Rain + fire",
};

export const MINI_SIZES = ["compact", "standard", "large"] as const;
export type MiniSize = (typeof MINI_SIZES)[number];

export const MINI_SIZE_LABELS: Record<MiniSize, string> = {
  compact: "Compact",
  standard: "Standard",
  large: "Large",
};

export const SOUND_LABELS: Record<SoundId, string> = {
  chime: "Chime",
  bell: "Bell",
  digital: "Digital",
  woodblock: "Woodblock",
  bowl: "Singing bowl",
};

export interface Project {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  projectId: string | null;
  title: string;
  notes: string;
  estimatedPomodoros: number;
  completedAt: string | null;
  dueDate: string | null;
  dueTime: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface Subtask {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface FocusSession {
  id: string;
  taskId: string | null;
  projectId: string | null;
  mode: TimerMode;
  status: SessionStatus;
  plannedSeconds: number;
  actualSeconds: number;
  startedAt: string;
  endedAt: string;
  createdAt: string;
}

export interface TimerSnapshot {
  mode: TimerMode;
  status: TimerStatus;
  taskId: string | null;
  durationSeconds: number;
  startedAt: string | null;
  endsAt: string | null;
  accumulatedSeconds: number;
  completedFocusCount: number;
  cyclePosition: number;
}

export interface Settings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  longBreakInterval: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  popOutOnStart: boolean;
  miniSize: MiniSize;
  miniShowTask: boolean;
  miniShowPips: boolean;
  miniClickThrough: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  focusEndSound: SoundId;
  breakEndSound: SoundId;
  tickingSound: boolean;
  ambientPreset: AmbientPreset;
  ambientVolume: number;
  ambientDuringBreaks: boolean;
  dailyGoalMinutes: number;
  weekStartsOn: 0 | 1;
  timeZone: string;
  reduceMotion: boolean;
  leaderboardEnabled: boolean;
  /** Use the optional local LLM for bot chat instead of template voices. */
  aiChatEnabled: boolean;
  /** Let bots file long-term memories about the user. */
  botsRememberMe: boolean;
  aiModelId: "qwen3.5-2b" | "qwen3-1.7b";
}

export interface TaskWithMeta extends Task {
  project: Project | null;
  subtasks: Subtask[];
  completedPomodoros: number;
}

export interface TimerSnapshotPayload {
  timer: TimerSnapshot;
  task: TaskWithMeta | null;
  project: Project | null;
  settings: Settings;
  serverNow: string;
  completedPomodoros: number;
}

export const DEFAULT_SETTINGS: Settings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  longBreakInterval: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  popOutOnStart: true,
  miniSize: "standard",
  miniShowTask: true,
  miniShowPips: true,
  miniClickThrough: false,
  soundEnabled: true,
  soundVolume: 0.7,
  focusEndSound: "chime",
  breakEndSound: "chime",
  tickingSound: false,
  ambientPreset: "none",
  ambientVolume: 0.5,
  ambientDuringBreaks: false,
  dailyGoalMinutes: 120,
  weekStartsOn: 1,
  timeZone: "UTC",
  reduceMotion: false,
  leaderboardEnabled: true,
  // On by default: when no model is downloaded yet, generation falls back
  // to template voices, so this never blocks chat.
  aiChatEnabled: true,
  botsRememberMe: true,
  aiModelId: "qwen3-1.7b",
};

export const SETTINGS_LIMITS = {
  focusMinutes: { min: 1, max: 120 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 90 },
  longBreakInterval: { min: 2 },
  dailyGoalMinutes: { min: 0, max: 720 },
  soundVolume: { min: 0, max: 1 },
  ambientVolume: { min: 0, max: 1 },
} as const;

export const MODE_LABELS: Record<TimerMode, string> = {
  focus: "Focus",
  shortBreak: "Short break",
  longBreak: "Long break",
};

export const MODE_SHORT_LABELS: Record<TimerMode, string> = {
  focus: "Focus",
  shortBreak: "Short",
  longBreak: "Long",
};

export const MAX_PIPS = 8;

/** Streak lengths worth celebrating, in days. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100, 365] as const;

export const PROJECT_COLORS = [
  "#E23A2E",
  "#2E6B4F",
  "#B7791F",
  "#2B5D8A",
  "#6B4C7A",
  "#6E6E68",
] as const;

export function projectColorAt(index: number): string {
  return PROJECT_COLORS[index % PROJECT_COLORS.length] ?? PROJECT_COLORS[0];
}

export function durationForMode(mode: TimerMode, settings: Settings): number {
  switch (mode) {
    case "focus":
      return settings.focusMinutes * 60;
    case "shortBreak":
      return settings.shortBreakMinutes * 60;
    case "longBreak":
      return settings.longBreakMinutes * 60;
  }
}

export function nextModeForCycle(cyclePosition: number, interval: number): TimerMode {
  const safeInterval = Math.max(2, interval);
  return cyclePosition >= safeInterval ? "longBreak" : "shortBreak";
}

export function isBreak(mode: TimerMode): boolean {
  return mode !== "focus";
}

/* ---------------- Leaderboard bots (simulated study partners) ---------------- */

export const BOT_ARCHETYPES = ["grinder", "strong", "solid", "casual", "light", "erratic"] as const;
export type BotArchetype = (typeof BOT_ARCHETYPES)[number];

export const BOT_DAY_MOODS = ["normal", "rest", "slump", "surge", "cram"] as const;
export type BotDayMood = (typeof BOT_DAY_MOODS)[number];

export interface BotVoice {
  /** 0–1: how often this bot speaks unprompted. */
  verbosity: number;
  /** 0–1: tendency to encourage others. */
  warmth: number;
  /** 0–1: tendency to react to overtakes and rivalries. */
  competitiveness: number;
  /** 0–1: joking frequency. */
  humor: number;
  /** 0–1: casualness (0 formal, 1 very casual). */
  casualness: number;
}

export interface BotPersonality {
  archetype: BotArchetype;
  /** Recurring study goals in this bot's own words (filled from their subject). */
  goals: string[];
  voice: BotVoice;
  /** Mean focused minutes on a normal weekday before daily noise. */
  baseMeanMinutes: number;
  /** Log-normal spread of daily totals (0 = clockwork, higher = volatile). */
  sigma: number;
  /** Earliest study start, in hours (fractions allowed). */
  wakeHour: number;
  /** Study ends by this hour; 24 = midnight. */
  sleepHour: number;
  /** Typical block length range in minutes. */
  blockMinutes: [number, number];
  /** Typical break length range in minutes. */
  breakMinutes: [number, number];
  /** 0–1, shown as consistency; drives rest-day frequency. */
  consistency: number;
  /** Probability of a rest day (0 focused minutes). */
  restChance: number;
  /** Multiplier on weekend days. */
  weekendFactor: number;
  /** Probability a given week is a surge (exam) week. */
  surgeWeekChance: number;
  /** Probability a given week is a slump week. */
  slumpWeekChance: number;
  /** Probability the day includes a long midday break. */
  lunchBreakChance: number;
  /** Erratic bots only: probability today is a deadline cram day. */
  cramChance: number;
}

export interface BotDefinition {
  slug: string;
  name: string;
  subject: string;
  color: string;
  trait: string;
  /** Lifetime focused hours before this install (seeded lore; drives tier assignment). */
  lifetimeHours: number;
  personality: BotPersonality;
  /** Assigned at seed time by lifetime-hours tier (see features/leaderboard/bots.ts). */
  squadSlug?: string;
}

export interface Bot extends BotDefinition {
  id: string;
  squadId: string | null;
  avatarStyle: string;
  avatarSeed: string;
  createdAt: string;
}

export interface SquadDefinition {
  slug: string;
  name: string;
  motto: string;
  color: string;
  /** Minimum lifetime focused hours needed to join this tier group. */
  requiredHours: number;
}

export interface Squad extends SquadDefinition {
  id: string;
  createdAt: string;
}

export const CHAT_SCOPES = ["global", "squad", "dm"] as const;
export type ChatScope = (typeof CHAT_SCOPES)[number];

export const CHAT_MESSAGE_KINDS = ["message", "system"] as const;
export type ChatMessageKind = (typeof CHAT_MESSAGE_KINDS)[number];

export interface ChatMessage {
  id: string;
  scope: ChatScope;
  squadId: string | null;
  /** Null for the user's own messages. */
  botId: string | null;
  /** For scope "dm": the friend bot this thread belongs to. */
  dmBotId: string | null;
  replyToId: string | null;
  threadRootId: string | null;
  body: string;
  kind: ChatMessageKind;
  eventKind: string | null;
  generatedBy: string;
  dedupeKey: string | null;
  createdAt: string;
}

export type ChatQueueStatus = "pending" | "done" | "skipped";

export interface ChatQueueEntry {
  id: string;
  scope: ChatScope;
  squadId: string | null;
  botId: string;
  dueAt: Date;
  kind: string;
  context: Record<string, unknown>;
  dedupeKey: string;
  status: ChatQueueStatus;
}

export const BOT_MEMORY_SUBJECTS = ["self", "user", "bot"] as const;
export type BotMemorySubject = (typeof BOT_MEMORY_SUBJECTS)[number];

export interface BotMemory {
  id: string;
  botId: string;
  subjectKind: BotMemorySubject;
  /** Bot slug when subjectKind is "bot"; empty otherwise. */
  subjectKey: string;
  kind: string;
  body: string;
  importance: number;
  dedupeKey: string;
  lastSeenAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface BotRelationship {
  botId: string;
  /** Bot slug, or "user" for the relationship with the app owner. */
  otherKey: string;
  affinity: number;
  familiarity: number;
  lastAt: string | null;
  updatedAt: string;
}

export interface Friendship {
  botId: string;
  createdAt: string;
}

export interface BotDayStat {
  botId: string;
  dateKey: string;
  totalSeconds: number;
  sessionCount: number;
  targetSeconds: number;
  mood: BotDayMood;
}
