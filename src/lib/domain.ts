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
  soundEnabled: boolean;
  soundVolume: number;
  focusEndSound: SoundId;
  breakEndSound: SoundId;
  tickingSound: boolean;
  dailyGoalMinutes: number;
  weekStartsOn: 0 | 1;
  timeZone: string;
  reduceMotion: boolean;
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
  soundEnabled: true,
  soundVolume: 0.7,
  focusEndSound: "chime",
  breakEndSound: "chime",
  tickingSound: false,
  dailyGoalMinutes: 120,
  weekStartsOn: 1,
  timeZone: "UTC",
  reduceMotion: false,
};

export const SETTINGS_LIMITS = {
  focusMinutes: { min: 1, max: 120 },
  shortBreakMinutes: { min: 1, max: 60 },
  longBreakMinutes: { min: 1, max: 90 },
  longBreakInterval: { min: 2 },
  dailyGoalMinutes: { min: 0, max: 720 },
  soundVolume: { min: 0, max: 1 },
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
