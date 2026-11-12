import { eq } from "drizzle-orm";
import type { TimerSnapshot } from "@/lib/domain";
import type { Database } from "../client";
import { timerState } from "../schema";
import { mapTimerSnapshot } from "./mappers";

const SINGLETON = "singleton";

export async function getTimerSnapshot(db: Database): Promise<TimerSnapshot> {
  const rows = await db.select().from(timerState).where(eq(timerState.id, SINGLETON)).limit(1);
  const row = rows[0];
  if (row) {
    return mapTimerSnapshot(row);
  }
  const [created] = await db
    .insert(timerState)
    .values({
      id: SINGLETON,
      mode: "focus",
      status: "idle",
      durationSeconds: 1500,
    })
    .returning();
  if (!created) {
    throw new Error("Could not initialize timer");
  }
  return mapTimerSnapshot(created);
}

export async function saveTimerSnapshot(
  db: Database,
  snapshot: TimerSnapshot,
): Promise<TimerSnapshot> {
  const [row] = await db
    .insert(timerState)
    .values({
      id: SINGLETON,
      mode: snapshot.mode,
      status: snapshot.status,
      taskId: snapshot.taskId,
      durationSeconds: snapshot.durationSeconds,
      startedAt: snapshot.startedAt ? new Date(snapshot.startedAt) : null,
      endsAt: snapshot.endsAt ? new Date(snapshot.endsAt) : null,
      accumulatedSeconds: snapshot.accumulatedSeconds,
      completedFocusCount: snapshot.completedFocusCount,
      cyclePosition: snapshot.cyclePosition,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: timerState.id,
      set: {
        mode: snapshot.mode,
        status: snapshot.status,
        taskId: snapshot.taskId,
        durationSeconds: snapshot.durationSeconds,
        startedAt: snapshot.startedAt ? new Date(snapshot.startedAt) : null,
        endsAt: snapshot.endsAt ? new Date(snapshot.endsAt) : null,
        accumulatedSeconds: snapshot.accumulatedSeconds,
        completedFocusCount: snapshot.completedFocusCount,
        cyclePosition: snapshot.cyclePosition,
        updatedAt: new Date(),
      },
    })
    .returning();
  if (!row) {
    throw new Error("Could not save timer");
  }
  return mapTimerSnapshot(row);
}

export async function clearTimerTask(db: Database, taskId: string): Promise<void> {
  await db
    .update(timerState)
    .set({ taskId: null, updatedAt: new Date() })
    .where(eq(timerState.taskId, taskId));
}

export async function deleteTimerState(db: Database): Promise<void> {
  await db.delete(timerState);
}
