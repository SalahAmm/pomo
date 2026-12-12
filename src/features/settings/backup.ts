import { asc } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  getAllMeta,
  getSettings,
  listAllFocusSessions,
  listAllProjects,
  listAllTasks,
  resetAllData,
  setMeta,
} from "@/db/repositories";
import { mapSubtask } from "@/db/repositories/mappers";
import {
  appMeta,
  focusSessions,
  projects,
  settings as settingsTable,
  subtasks,
  tasks,
} from "@/db/schema";
import {
  AMBIENT_IDS,
  MINI_SIZES,
  SESSION_STATUSES,
  SOUND_IDS,
  TIMER_MODES,
  type FocusSession,
  type Project,
  type Subtask,
  type Task,
} from "@/lib/domain";
import { settingsSchema } from "@/lib/validation";

const isoString = z.string().min(1);
const nullableIso = z.string().min(1).nullable();
const timeString = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
  .nullable();

const projectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(200),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  sortOrder: z.number().int(),
  archivedAt: nullableIso,
  createdAt: isoString,
  updatedAt: isoString,
});

const taskSchema = z.object({
  id: z.string().min(1),
  projectId: z.string().min(1).nullable(),
  title: z.string().min(1).max(200),
  notes: z.string().max(5000),
  estimatedPomodoros: z.number().int().min(0).max(20),
  completedAt: nullableIso,
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable(),
  dueTime: timeString.optional().default(null),
  sortOrder: z.number().int(),
  createdAt: isoString,
  updatedAt: isoString,
  deletedAt: nullableIso,
});

const subtaskSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1),
  title: z.string().min(1).max(200),
  completed: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: isoString,
});

const sessionSchema = z.object({
  id: z.string().min(1),
  taskId: z.string().min(1).nullable(),
  projectId: z.string().min(1).nullable(),
  mode: z.enum(TIMER_MODES),
  status: z.enum(SESSION_STATUSES),
  plannedSeconds: z.number().int().min(0),
  actualSeconds: z.number().int().min(0),
  startedAt: isoString,
  endedAt: isoString,
  createdAt: isoString,
});

export const backupSchema = z.object({
  app: z.literal("pomo"),
  version: z.literal(1),
  exportedAt: isoString,
  projects: z.array(projectSchema),
  tasks: z.array(taskSchema),
  subtasks: z.array(subtaskSchema),
  sessions: z.array(sessionSchema),
  settings: settingsSchema.extend({
    focusEndSound: z.enum(SOUND_IDS).optional().default("chime"),
    breakEndSound: z.enum(SOUND_IDS).optional().default("chime"),
    // Optional for backups predating pop-out controls and ambience.
    miniSize: z.enum(MINI_SIZES).optional().default("standard"),
    miniShowTask: z.boolean().optional().default(true),
    miniShowPips: z.boolean().optional().default(true),
    miniClickThrough: z.boolean().optional().default(false),
    popOutOnStart: z.boolean().optional().default(true),
    ambientPreset: z
      .enum(["none", ...AMBIENT_IDS])
      .optional()
      .default("none"),
    ambientVolume: z.coerce.number().min(0).max(1).optional().default(0.5),
    ambientDuringBreaks: z.boolean().optional().default(false),
  }),
  meta: z.record(z.string(), z.string()).optional().default({}),
});

export type PomoBackup = z.infer<typeof backupSchema>;

export async function getBackup(): Promise<PomoBackup> {
  const db = await getDb();
  const [projectRows, taskRows, subtaskRows, sessions, settings, meta] = await Promise.all([
    listAllProjects(db),
    listAllTasks(db),
    db.select().from(subtasks).orderBy(asc(subtasks.sortOrder)),
    listAllFocusSessions(db),
    getSettings(db),
    getAllMeta(db),
  ]);

  return {
    app: "pomo",
    version: 1,
    exportedAt: new Date().toISOString(),
    projects: projectRows,
    tasks: taskRows,
    subtasks: subtaskRows.map(mapSubtask),
    sessions,
    settings,
    meta,
  };
}

export async function exportJson(): Promise<string> {
  return JSON.stringify(await getBackup(), null, 2);
}

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export async function exportSessionsCsv(): Promise<string> {
  const db = await getDb();
  const [sessions, projectsList, tasksList] = await Promise.all([
    listAllFocusSessions(db),
    listAllProjects(db),
    listAllTasks(db),
  ]);
  const projectNames = new Map(projectsList.map((project) => [project.id, project.name]));
  const taskNames = new Map(tasksList.map((task) => [task.id, task.title]));
  const header = [
    "id",
    "task",
    "project",
    "mode",
    "status",
    "plannedSeconds",
    "actualSeconds",
    "startedAt",
    "endedAt",
  ];
  const rows = sessions.map((session: FocusSession) => [
    session.id,
    session.taskId ? (taskNames.get(session.taskId) ?? "") : "",
    session.projectId ? (projectNames.get(session.projectId) ?? "") : "",
    session.mode,
    session.status,
    String(session.plannedSeconds),
    String(session.actualSeconds),
    session.startedAt,
    session.endedAt,
  ]);
  return [header, ...rows].map((row) => row.map((cell) => csvCell(cell)).join(",")).join("\r\n");
}

export async function importBackup(jsonText: string): Promise<void> {
  let raw: unknown;
  try {
    raw = JSON.parse(jsonText);
  } catch {
    throw new Error("That file isn't valid JSON");
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error("That doesn't look like a Pomo backup");
  }
  const data = parsed.data;
  const db = await getDb();

  await resetAllData(db);

  if (data.projects.length > 0) {
    await db.insert(projects).values(
      data.projects.map((project: Project) => ({
        ...project,
        archivedAt: project.archivedAt ? new Date(project.archivedAt) : null,
        createdAt: new Date(project.createdAt),
        updatedAt: new Date(project.updatedAt),
      })),
    );
  }

  if (data.tasks.length > 0) {
    await db.insert(tasks).values(
      data.tasks.map((task: Task) => ({
        ...task,
        completedAt: task.completedAt ? new Date(task.completedAt) : null,
        createdAt: new Date(task.createdAt),
        updatedAt: new Date(task.updatedAt),
        deletedAt: task.deletedAt ? new Date(task.deletedAt) : null,
      })),
    );
  }

  if (data.subtasks.length > 0) {
    await db.insert(subtasks).values(
      data.subtasks.map((subtask: Subtask) => ({
        ...subtask,
        createdAt: new Date(subtask.createdAt),
      })),
    );
  }

  if (data.sessions.length > 0) {
    await db.insert(focusSessions).values(
      data.sessions.map((session) => ({
        ...session,
        startedAt: new Date(session.startedAt),
        endedAt: new Date(session.endedAt),
        createdAt: new Date(session.createdAt),
      })),
    );
  }

  await db.insert(settingsTable).values({ id: "singleton", data: data.settings });

  const metaEntries = Object.entries(data.meta);
  if (metaEntries.length > 0) {
    await db.insert(appMeta).values(
      metaEntries.map(([key, value]) => ({
        key,
        value,
        updatedAt: new Date(),
      })),
    );
  }

  await setMeta(db, "onboarded", "1");
}
