import type {
  FocusSession,
  Project,
  SessionStatus,
  Subtask,
  Task,
  TimerMode,
  TimerSnapshot,
  TimerStatus,
} from "@/lib/domain";
import type { FocusSessionRow, ProjectRow, SubtaskRow, TaskRow, TimerStateRow } from "../schema";

function iso(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export function mapProject(row: ProjectRow): Project {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    sortOrder: row.sortOrder,
    archivedAt: iso(row.archivedAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapTask(row: TaskRow): Task {
  return {
    id: row.id,
    projectId: row.projectId,
    title: row.title,
    notes: row.notes,
    estimatedPomodoros: row.estimatedPomodoros,
    completedAt: iso(row.completedAt),
    dueDate: row.dueDate,
    dueTime: row.dueTime,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    deletedAt: iso(row.deletedAt),
  };
}

export function mapSubtask(row: SubtaskRow): Subtask {
  return {
    id: row.id,
    taskId: row.taskId,
    title: row.title,
    completed: row.completed,
    sortOrder: row.sortOrder,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapFocusSession(row: FocusSessionRow): FocusSession {
  return {
    id: row.id,
    taskId: row.taskId,
    projectId: row.projectId,
    mode: row.mode as TimerMode,
    status: row.status as SessionStatus,
    plannedSeconds: row.plannedSeconds,
    actualSeconds: row.actualSeconds,
    startedAt: row.startedAt.toISOString(),
    endedAt: row.endedAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapTimerSnapshot(row: TimerStateRow): TimerSnapshot {
  return {
    mode: row.mode as TimerMode,
    status: row.status as TimerStatus,
    taskId: row.taskId,
    durationSeconds: row.durationSeconds,
    startedAt: iso(row.startedAt),
    endsAt: iso(row.endsAt),
    accumulatedSeconds: row.accumulatedSeconds,
    completedFocusCount: row.completedFocusCount,
    cyclePosition: row.cyclePosition,
  };
}
