import { and, asc, desc, eq, ilike, inArray, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { newId } from "@/lib/ids";
import type { Subtask, Task, TaskView, TaskWithMeta } from "@/lib/domain";
import type { Database } from "../client";
import { focusSessions, projects, subtasks, tasks } from "../schema";
import { mapProject, mapSubtask, mapTask } from "./mappers";

export interface TaskCreateInput {
  title: string;
  notes?: string;
  projectId?: string | null;
  estimatedPomodoros?: number;
  dueDate?: string | null;
  dueTime?: string | null;
}

export interface TaskUpdateInput {
  title?: string;
  notes?: string;
  projectId?: string | null;
  estimatedPomodoros?: number;
  dueDate?: string | null;
  dueTime?: string | null;
}

export interface ListTasksOptions {
  view?: TaskView;
  projectId?: string | null;
  search?: string;
  today?: string;
  limit?: number;
}

export async function listTasks(
  db: Database,
  options: ListTasksOptions = {},
): Promise<TaskWithMeta[]> {
  const conditions = [isNull(tasks.deletedAt)];
  const view = options.view ?? "all";
  const today = options.today ?? new Date().toISOString().slice(0, 10);

  if (view === "completed") {
    conditions.push(isNotNull(tasks.completedAt));
  } else {
    conditions.push(isNull(tasks.completedAt));
    if (view === "today") {
      const todayCondition = or(lte(tasks.dueDate, today), isNull(tasks.dueDate));
      if (todayCondition) {
        conditions.push(todayCondition);
      }
    }
    if (view === "upcoming") {
      conditions.push(sql`${tasks.dueDate} > ${today}`);
    }
  }

  if (options.projectId !== undefined) {
    conditions.push(
      options.projectId === null ? isNull(tasks.projectId) : eq(tasks.projectId, options.projectId),
    );
  }

  const search = options.search?.trim();
  if (search) {
    const searchCondition = or(
      ilike(tasks.title, `%${search}%`),
      ilike(tasks.notes, `%${search}%`),
    );
    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  const rows = await db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .orderBy(
      view === "completed" ? desc(tasks.completedAt) : asc(tasks.sortOrder),
      asc(tasks.createdAt),
    )
    .limit(options.limit ?? (view === "completed" ? 100 : 500));

  const mapped = rows.map(mapTask);
  if (view === "today") {
    mapped.sort((a, b) => {
      const dueRank = (task: Task) => {
        if (!task.dueDate) return 1;
        if (task.dueDate < today) return 0;
        return 2;
      };
      const rank = dueRank(a) - dueRank(b);
      if (rank !== 0) return rank;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate < b.dueDate ? -1 : 1;
      }
      return a.sortOrder - b.sortOrder;
    });
  }

  return attachTaskMeta(db, mapped);
}

export async function listAllTasks(db: Database): Promise<Task[]> {
  const rows = await db.select().from(tasks).orderBy(asc(tasks.sortOrder), asc(tasks.createdAt));
  return rows.map(mapTask);
}

export async function getTask(db: Database, id: string): Promise<Task | null> {
  const rows = await db.select().from(tasks).where(eq(tasks.id, id)).limit(1);
  const row = rows[0];
  return row ? mapTask(row) : null;
}

export async function getTaskWithMeta(db: Database, id: string): Promise<TaskWithMeta | null> {
  const task = await getTask(db, id);
  if (!task) {
    return null;
  }
  const [withMeta] = await attachTaskMeta(db, [task]);
  return withMeta ?? null;
}

export async function createTask(db: Database, input: TaskCreateInput): Promise<Task> {
  const [maxRow] = await db
    .select({ value: sql<number>`coalesce(max(${tasks.sortOrder}), -1)` })
    .from(tasks);
  const [row] = await db
    .insert(tasks)
    .values({
      id: newId("tsk"),
      title: input.title,
      notes: input.notes ?? "",
      projectId: input.projectId ?? null,
      estimatedPomodoros: input.estimatedPomodoros ?? 0,
      dueDate: input.dueDate ?? null,
      dueTime: input.dueTime ?? null,
      sortOrder: (maxRow?.value ?? -1) + 1,
    })
    .returning();
  if (!row) {
    throw new Error("Could not create task");
  }
  return mapTask(row);
}

export async function updateTask(db: Database, id: string, input: TaskUpdateInput): Promise<Task> {
  const [row] = await db
    .update(tasks)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(input.projectId !== undefined ? { projectId: input.projectId } : {}),
      ...(input.estimatedPomodoros !== undefined
        ? { estimatedPomodoros: input.estimatedPomodoros }
        : {}),
      ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
      ...(input.dueTime !== undefined ? { dueTime: input.dueTime } : {}),
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id))
    .returning();
  if (!row) {
    throw new Error("Task not found");
  }
  return mapTask(row);
}

export async function toggleTaskCompleted(
  db: Database,
  id: string,
  completed: boolean,
): Promise<Task> {
  const [row] = await db
    .update(tasks)
    .set({
      completedAt: completed ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, id))
    .returning();
  if (!row) {
    throw new Error("Task not found");
  }
  return mapTask(row);
}

export async function softDeleteTask(db: Database, id: string): Promise<void> {
  await db
    .update(tasks)
    .set({ deletedAt: new Date(), updatedAt: new Date() })
    .where(eq(tasks.id, id));
}

export async function restoreTask(db: Database, id: string): Promise<void> {
  await db.update(tasks).set({ deletedAt: null, updatedAt: new Date() }).where(eq(tasks.id, id));
}

export async function reorderTasks(db: Database, ids: string[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx
        .update(tasks)
        .set({ sortOrder: index, updatedAt: new Date() })
        .where(eq(tasks.id, id));
    }
  });
}

export async function listSubtasks(db: Database, taskId: string): Promise<Subtask[]> {
  const rows = await db
    .select()
    .from(subtasks)
    .where(eq(subtasks.taskId, taskId))
    .orderBy(asc(subtasks.sortOrder), asc(subtasks.createdAt));
  return rows.map(mapSubtask);
}

export async function createSubtask(db: Database, taskId: string, title: string): Promise<Subtask> {
  const [maxRow] = await db
    .select({ value: sql<number>`coalesce(max(${subtasks.sortOrder}), -1)` })
    .from(subtasks)
    .where(eq(subtasks.taskId, taskId));
  const [row] = await db
    .insert(subtasks)
    .values({
      id: newId("sub"),
      taskId,
      title,
      sortOrder: (maxRow?.value ?? -1) + 1,
    })
    .returning();
  if (!row) {
    throw new Error("Could not create subtask");
  }
  return mapSubtask(row);
}

export async function updateSubtask(
  db: Database,
  id: string,
  input: { title?: string; completed?: boolean },
): Promise<Subtask> {
  const [row] = await db
    .update(subtasks)
    .set({
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.completed !== undefined ? { completed: input.completed } : {}),
    })
    .where(eq(subtasks.id, id))
    .returning();
  if (!row) {
    throw new Error("Subtask not found");
  }
  return mapSubtask(row);
}

export async function deleteSubtask(db: Database, id: string): Promise<void> {
  await db.delete(subtasks).where(eq(subtasks.id, id));
}

export async function getCompletedPomodoroCounts(
  db: Database,
  taskIds: string[],
): Promise<Map<string, number>> {
  if (taskIds.length === 0) {
    return new Map();
  }
  const rows = await db
    .select({
      taskId: focusSessions.taskId,
      count: sql<number>`count(*)::int`,
    })
    .from(focusSessions)
    .where(
      and(
        inArray(focusSessions.taskId, taskIds),
        eq(focusSessions.mode, "focus"),
        eq(focusSessions.status, "completed"),
      ),
    )
    .groupBy(focusSessions.taskId);
  const counts = new Map<string, number>();
  for (const row of rows) {
    if (row.taskId) {
      counts.set(row.taskId, Number(row.count));
    }
  }
  return counts;
}

async function attachTaskMeta(db: Database, taskRows: Task[]): Promise<TaskWithMeta[]> {
  if (taskRows.length === 0) {
    return [];
  }
  const taskIds = taskRows.map((task) => task.id);
  const projectIds = [
    ...new Set(taskRows.map((task) => task.projectId).filter(Boolean)),
  ] as string[];

  const [projectRows, subtaskRows, counts] = await Promise.all([
    projectIds.length > 0
      ? db.select().from(projects).where(inArray(projects.id, projectIds))
      : Promise.resolve([]),
    db
      .select()
      .from(subtasks)
      .where(inArray(subtasks.taskId, taskIds))
      .orderBy(asc(subtasks.sortOrder), asc(subtasks.createdAt)),
    getCompletedPomodoroCounts(db, taskIds),
  ]);

  const projectMap = new Map(projectRows.map((row) => [row.id, mapProject(row)]));
  const subtasksByTask = new Map<string, Subtask[]>();
  for (const row of subtaskRows) {
    const list = subtasksByTask.get(row.taskId) ?? [];
    list.push(mapSubtask(row));
    subtasksByTask.set(row.taskId, list);
  }

  return taskRows.map((task) => ({
    ...task,
    project: task.projectId ? (projectMap.get(task.projectId) ?? null) : null,
    subtasks: subtasksByTask.get(task.id) ?? [],
    completedPomodoros: counts.get(task.id) ?? 0,
  }));
}
