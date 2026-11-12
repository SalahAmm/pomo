import { and, asc, desc, eq, gte, lte } from "drizzle-orm";
import { newId } from "@/lib/ids";
import type { FocusSession, SessionStatus, TimerMode } from "@/lib/domain";
import type { Database } from "../client";
import { focusSessions } from "../schema";
import { mapFocusSession } from "./mappers";

export interface SessionCreateInput {
  taskId: string | null;
  projectId: string | null;
  mode: TimerMode;
  status: SessionStatus;
  plannedSeconds: number;
  actualSeconds: number;
  startedAt: Date;
  endedAt: Date;
}

export interface ListSessionsOptions {
  from?: Date;
  to?: Date;
  taskId?: string;
  mode?: TimerMode;
}

export async function createFocusSession(
  db: Database,
  input: SessionCreateInput,
): Promise<FocusSession> {
  const [row] = await db
    .insert(focusSessions)
    .values({
      id: newId("ses"),
      taskId: input.taskId,
      projectId: input.projectId,
      mode: input.mode,
      status: input.status,
      plannedSeconds: Math.max(0, Math.round(input.plannedSeconds)),
      actualSeconds: Math.max(0, Math.round(input.actualSeconds)),
      startedAt: input.startedAt,
      endedAt: input.endedAt,
    })
    .returning();
  if (!row) {
    throw new Error("Could not log focus session");
  }
  return mapFocusSession(row);
}

export async function listFocusSessions(
  db: Database,
  options: ListSessionsOptions = {},
): Promise<FocusSession[]> {
  const conditions = [];
  if (options.from) {
    conditions.push(gte(focusSessions.startedAt, options.from));
  }
  if (options.to) {
    conditions.push(lte(focusSessions.startedAt, options.to));
  }
  if (options.taskId) {
    conditions.push(eq(focusSessions.taskId, options.taskId));
  }
  if (options.mode) {
    conditions.push(eq(focusSessions.mode, options.mode));
  }

  const query = db.select().from(focusSessions);
  const rows = conditions.length
    ? await query.where(and(...conditions)).orderBy(asc(focusSessions.startedAt))
    : await query.orderBy(asc(focusSessions.startedAt));
  return rows.map(mapFocusSession);
}

export async function listAllFocusSessions(db: Database): Promise<FocusSession[]> {
  const rows = await db.select().from(focusSessions).orderBy(asc(focusSessions.startedAt));
  return rows.map(mapFocusSession);
}

export async function listSessionsForTask(db: Database, taskId: string): Promise<FocusSession[]> {
  const rows = await db
    .select()
    .from(focusSessions)
    .where(eq(focusSessions.taskId, taskId))
    .orderBy(desc(focusSessions.startedAt));
  return rows.map(mapFocusSession);
}

export async function countCompletedPomodorosForTask(
  db: Database,
  taskId: string,
): Promise<number> {
  const rows = await db
    .select()
    .from(focusSessions)
    .where(
      and(
        eq(focusSessions.taskId, taskId),
        eq(focusSessions.mode, "focus"),
        eq(focusSessions.status, "completed"),
      ),
    );
  return rows.length;
}
