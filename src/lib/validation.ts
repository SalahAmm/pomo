import { z } from "zod";
import {
  AMBIENT_IDS,
  MINI_SIZES,
  RANGE_PRESETS,
  SETTINGS_LIMITS,
  SOUND_IDS,
  STATS_PERIODS,
  STATS_VIEWS,
  TIMER_MODES,
  VIEWS,
} from "./domain";

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-11-08");
const timeKey = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 14:30");

export const taskInputSchema = z.object({
  title: z.string().trim().min(1, "Give the task a title").max(200, "Keep it under 200 characters"),
  notes: z.string().trim().max(5000).optional().default(""),
  projectId: z.string().trim().min(1).nullable().optional().default(null),
  estimatedPomodoros: z.coerce.number().int().min(0).max(20).optional().default(0),
  dueDate: dateKey.nullable().optional().default(null),
  dueTime: timeKey.nullable().optional().default(null),
});

export const taskUpdateSchema = taskInputSchema.extend({
  id: z.string().min(1),
});

export const taskIdSchema = z.object({
  id: z.string().min(1),
});

export const taskToggleSchema = z.object({
  id: z.string().min(1),
  completed: z.boolean(),
});

export const taskReorderSchema = z.object({
  ids: z.array(z.string().min(1)).max(500),
});

export const quickAddSchema = z.object({
  text: z.string().trim().min(1, "Type a task").max(300),
  projectId: z.string().min(1).nullable().optional().default(null),
});

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, "Name the project").max(60, "Keep it under 60 characters"),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour")
    .optional()
    .default("#E23A2E"),
});

export const projectUpdateSchema = projectInputSchema.extend({
  id: z.string().min(1),
});

export const projectIdSchema = z.object({
  id: z.string().min(1),
});

export const subtaskInputSchema = z.object({
  taskId: z.string().min(1),
  title: z.string().trim().min(1, "Name the subtask").max(200),
});

export const subtaskUpdateSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  completed: z.boolean().optional(),
});

export const subtaskIdSchema = z.object({
  id: z.string().min(1),
});

export const timerStartSchema = z.object({
  mode: z.enum(TIMER_MODES),
  taskId: z.string().min(1).nullable().optional().default(null),
});

export const timerTaskSchema = z.object({
  taskId: z.string().min(1).nullable(),
});

export const timerModeSchema = z.object({
  mode: z.enum(TIMER_MODES),
});

export const timerFinalizeSchema = z.object({
  action: z.enum(["complete", "abandon", "skip"]),
});

export const settingsSchema = z.object({
  focusMinutes: z.coerce
    .number()
    .int()
    .min(SETTINGS_LIMITS.focusMinutes.min)
    .max(SETTINGS_LIMITS.focusMinutes.max),
  shortBreakMinutes: z.coerce
    .number()
    .int()
    .min(SETTINGS_LIMITS.shortBreakMinutes.min)
    .max(SETTINGS_LIMITS.shortBreakMinutes.max),
  longBreakMinutes: z.coerce
    .number()
    .int()
    .min(SETTINGS_LIMITS.longBreakMinutes.min)
    .max(SETTINGS_LIMITS.longBreakMinutes.max),
  longBreakInterval: z.coerce.number().int().min(SETTINGS_LIMITS.longBreakInterval.min),
  autoStartBreaks: z.boolean(),
  autoStartFocus: z.boolean(),
  popOutOnStart: z.boolean(),
  miniSize: z.enum(MINI_SIZES),
  miniShowTask: z.boolean(),
  miniShowPips: z.boolean(),
  miniClickThrough: z.boolean(),
  soundEnabled: z.boolean(),
  soundVolume: z.coerce
    .number()
    .min(SETTINGS_LIMITS.soundVolume.min)
    .max(SETTINGS_LIMITS.soundVolume.max),
  focusEndSound: z.enum(SOUND_IDS),
  breakEndSound: z.enum(SOUND_IDS),
  tickingSound: z.boolean(),
  ambientPreset: z.enum(["none", ...AMBIENT_IDS]),
  ambientVolume: z.coerce
    .number()
    .min(SETTINGS_LIMITS.ambientVolume.min)
    .max(SETTINGS_LIMITS.ambientVolume.max),
  ambientDuringBreaks: z.boolean(),
  dailyGoalMinutes: z.coerce
    .number()
    .int()
    .min(SETTINGS_LIMITS.dailyGoalMinutes.min)
    .max(SETTINGS_LIMITS.dailyGoalMinutes.max),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  timeZone: z.string().min(1).max(100),
  reduceMotion: z.boolean(),
  leaderboardEnabled: z.boolean(),
  aiChatEnabled: z.boolean(),
  botsRememberMe: z.boolean(),
  aiModelId: z.enum(["qwen3.5-2b", "qwen3-1.7b"]),
});

export const settingsUpdateSchema = settingsSchema.partial();

export const rangePresetSchema = z.enum(RANGE_PRESETS);
export const statsPeriodSchema = z.enum(STATS_PERIODS);
export const statsViewSchema = z.enum(STATS_VIEWS);
export const taskViewSchema = z.enum(VIEWS);

export const exportSchema = z.object({
  format: z.enum(["json", "csv"]),
});

export const importSchema = z.object({
  json: z.string().min(2, "Paste a Pomo export"),
});

export const commandSchema = z.object({
  command: z.string().min(1),
});

export type TaskInput = z.infer<typeof taskInputSchema>;
export type ProjectInput = z.infer<typeof projectInputSchema>;
export type SettingsUpdate = z.infer<typeof settingsUpdateSchema>;
export type QuickAddInput = z.infer<typeof quickAddSchema>;
