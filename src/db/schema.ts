import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import type {
  BotDayMood,
  BotMemorySubject,
  BotPersonality,
  ChatMessageKind,
  ChatQueueStatus,
  ChatScope,
  Settings,
} from "../lib/domain";

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    color: text("color").notNull().default("#E23A2E"),
    sortOrder: integer("sort_order").notNull().default(0),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("projects_archived_idx").on(table.archivedAt)],
);

export const tasks = pgTable(
  "tasks",
  {
    id: text("id").primaryKey(),
    projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    notes: text("notes").notNull().default(""),
    estimatedPomodoros: integer("estimated_pomodoros").notNull().default(0),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    dueDate: text("due_date"),
    dueTime: text("due_time"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("tasks_project_idx").on(table.projectId),
    index("tasks_completed_idx").on(table.completedAt),
    index("tasks_due_idx").on(table.dueDate),
    index("tasks_deleted_idx").on(table.deletedAt),
  ],
);

export const subtasks = pgTable(
  "subtasks",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id")
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    completed: boolean("completed").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("subtasks_task_idx").on(table.taskId)],
);

export const focusSessions = pgTable(
  "focus_sessions",
  {
    id: text("id").primaryKey(),
    taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
    projectId: text("project_id").references(() => projects.id, { onDelete: "set null" }),
    mode: text("mode").notNull().default("focus"),
    status: text("status").notNull(),
    plannedSeconds: integer("planned_seconds").notNull(),
    actualSeconds: integer("actual_seconds").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("sessions_started_idx").on(table.startedAt),
    index("sessions_task_idx").on(table.taskId),
    index("sessions_mode_idx").on(table.mode),
    index("sessions_status_idx").on(table.status),
  ],
);

export const timerState = pgTable("timer_state", {
  id: text("id").primaryKey().default("singleton"),
  mode: text("mode").notNull().default("focus"),
  status: text("status").notNull().default("idle"),
  taskId: text("task_id").references(() => tasks.id, { onDelete: "set null" }),
  durationSeconds: integer("duration_seconds").notNull().default(1500),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endsAt: timestamp("ends_at", { withTimezone: true }),
  accumulatedSeconds: integer("accumulated_seconds").notNull().default(0),
  completedFocusCount: integer("completed_focus_count").notNull().default(0),
  cyclePosition: integer("cycle_position").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: text("id").primaryKey().default("singleton"),
  data: jsonb("data").$type<Settings>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const squads = pgTable(
  "squads",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    motto: text("motto").notNull().default(""),
    color: text("color").notNull().default("#E23A2E"),
    requiredHours: integer("required_hours").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("squads_slug_idx").on(table.slug)],
);

export const bots = pgTable(
  "bots",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    subject: text("subject").notNull().default(""),
    color: text("color").notNull().default("#E23A2E"),
    trait: text("trait").notNull().default(""),
    squadId: text("squad_id").references(() => squads.id, { onDelete: "set null" }),
    avatarStyle: text("avatar_style").notNull().default("adventurer"),
    avatarSeed: text("avatar_seed").notNull().default(""),
    personality: jsonb("personality").$type<BotPersonality>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("bots_slug_idx").on(table.slug),
    index("bots_squad_idx").on(table.squadId),
  ],
);

export const botDayStats = pgTable(
  "bot_day_stats",
  {
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    dateKey: text("date_key").notNull(),
    totalSeconds: integer("total_seconds").notNull(),
    sessionCount: integer("session_count").notNull().default(0),
    targetSeconds: integer("target_seconds").notNull().default(0),
    mood: text("mood").$type<BotDayMood>().notNull().default("normal"),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.botId, table.dateKey] }),
    index("botday_date_idx").on(table.dateKey),
    index("botday_bot_idx").on(table.botId),
  ],
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: text("id").primaryKey(),
    scope: text("scope").$type<ChatScope>().notNull().default("global"),
    squadId: text("squad_id").references(() => squads.id, { onDelete: "cascade" }),
    botId: text("bot_id").references(() => bots.id, { onDelete: "cascade" }),
    dmBotId: text("dm_bot_id").references(() => bots.id, { onDelete: "cascade" }),
    replyToId: text("reply_to_id"),
    threadRootId: text("thread_root_id"),
    body: text("body").notNull(),
    kind: text("kind").$type<ChatMessageKind>().notNull().default("message"),
    eventKind: text("event_kind"),
    generatedBy: text("generated_by").notNull().default("template"),
    dedupeKey: text("dedupe_key"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chat_scope_created_idx").on(table.scope, table.squadId, table.createdAt),
    index("chat_bot_idx").on(table.botId),
    uniqueIndex("chat_dedupe_idx").on(table.dedupeKey),
  ],
);

export const chatQueue = pgTable(
  "chat_queue",
  {
    id: text("id").primaryKey(),
    scope: text("scope").$type<ChatScope>().notNull().default("global"),
    squadId: text("squad_id").references(() => squads.id, { onDelete: "cascade" }),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    kind: text("kind").notNull(),
    context: jsonb("context").$type<Record<string, unknown>>().notNull().default({}),
    dedupeKey: text("dedupe_key").notNull(),
    status: text("status").$type<ChatQueueStatus>().notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("chatqueue_due_idx").on(table.status, table.dueAt),
    uniqueIndex("chatqueue_dedupe_idx").on(table.dedupeKey),
  ],
);

export const botMemories = pgTable(
  "bot_memories",
  {
    id: text("id").primaryKey(),
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    subjectKind: text("subject_kind").$type<BotMemorySubject>().notNull().default("self"),
    subjectKey: text("subject_key").notNull().default(""),
    kind: text("kind").notNull().default("fact"),
    body: text("body").notNull(),
    importance: integer("importance").notNull().default(3),
    dedupeKey: text("dedupe_key").notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("botmem_bot_idx").on(table.botId, table.importance),
    uniqueIndex("botmem_dedupe_idx").on(table.dedupeKey),
  ],
);

export const botRelationships = pgTable(
  "bot_relationships",
  {
    botId: text("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    otherKey: text("other_key").notNull(),
    affinity: integer("affinity").notNull().default(0),
    familiarity: integer("familiarity").notNull().default(0),
    lastAt: timestamp("last_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.botId, table.otherKey] }),
    index("botrel_bot_idx").on(table.botId),
  ],
);

export const friendships = pgTable("friendships", {
  botId: text("bot_id")
    .primaryKey()
    .references(() => bots.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type ProjectRow = typeof projects.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type SubtaskRow = typeof subtasks.$inferSelect;
export type FocusSessionRow = typeof focusSessions.$inferSelect;
export type TimerStateRow = typeof timerState.$inferSelect;
export type SettingsRow = typeof settings.$inferSelect;
export type AppMetaRow = typeof appMeta.$inferSelect;
export type BotRow = typeof bots.$inferSelect;
export type BotDayStatRow = typeof botDayStats.$inferSelect;
export type SquadRow = typeof squads.$inferSelect;
export type ChatMessageRow = typeof chatMessages.$inferSelect;
export type ChatQueueRow = typeof chatQueue.$inferSelect;
export type BotMemoryRow = typeof botMemories.$inferSelect;
export type BotRelationshipRow = typeof botRelationships.$inferSelect;
export type FriendshipRow = typeof friendships.$inferSelect;
