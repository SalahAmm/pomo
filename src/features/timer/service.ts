import type { Database } from "@/db/client";
import { getDb } from "@/db/client";
import {
  createFocusSession,
  getSettings,
  getTask,
  getTaskWithMeta,
  getTimerSnapshot,
  saveTimerSnapshot,
} from "@/db/repositories";
import {
  durationForMode,
  type SessionStatus,
  type Settings,
  type TimerMode,
  type TimerSnapshot,
  type TimerSnapshotPayload,
} from "@/lib/domain";
import {
  actualSecondsForFinalize,
  elapsedSeconds,
  initialTimerState,
  machineToSnapshot,
  nextBreakMode,
  reduceTimer,
  remainingSeconds,
  type TimerMachineState,
} from "./state-machine";

function hydrate(snapshot: TimerSnapshot, settings: Settings): TimerMachineState {
  return reduceTimer(
    initialTimerState(snapshot.mode, snapshot.durationSeconds, settings.longBreakInterval),
    {
      type: "HYDRATE",
      snapshot,
      longBreakInterval: settings.longBreakInterval,
    },
  );
}

async function normalizeTimer(
  db: Database,
  snapshot: TimerSnapshot,
  settings: Settings,
  now: number,
): Promise<TimerSnapshot> {
  if (snapshot.status === "running") {
    const machine = hydrate(snapshot, settings);
    if (remainingSeconds(machine, now) <= 0) {
      const finished = reduceTimer(machine, { type: "FINISH", now });
      return saveTimerSnapshot(db, machineToSnapshot(finished));
    }
    return snapshot;
  }

  if (snapshot.status === "idle") {
    const durationSeconds = durationForMode(snapshot.mode, settings);
    if (snapshot.durationSeconds !== durationSeconds) {
      return saveTimerSnapshot(db, { ...snapshot, durationSeconds });
    }
  }

  return snapshot;
}

async function buildPayload(
  db: Database,
  snapshot: TimerSnapshot,
  settings: Settings,
  now: number,
): Promise<TimerSnapshotPayload> {
  const task = snapshot.taskId ? await getTaskWithMeta(db, snapshot.taskId) : null;
  const visibleTask = task && !task.deletedAt ? task : null;
  return {
    timer: snapshot,
    task: visibleTask,
    project: visibleTask?.project ?? null,
    settings,
    serverNow: new Date(now).toISOString(),
    completedPomodoros: visibleTask?.completedPomodoros ?? 0,
  };
}

async function getContext() {
  const db = await getDb();
  const settings = await getSettings(db);
  const now = Date.now();
  const snapshot = await normalizeTimer(db, await getTimerSnapshot(db), settings, now);
  return { db, settings, now, snapshot };
}

async function logFocusSession(
  db: Database,
  snapshot: TimerSnapshot,
  taskProjectId: string | null,
  status: SessionStatus,
  actualSeconds: number,
  now: number,
): Promise<void> {
  if (snapshot.mode !== "focus" || !snapshot.startedAt) {
    return;
  }
  const actual = Math.max(0, Math.round(actualSeconds));
  if (actual < 1) {
    return;
  }
  await createFocusSession(db, {
    taskId: snapshot.taskId,
    projectId: taskProjectId,
    mode: "focus",
    status,
    plannedSeconds: snapshot.durationSeconds,
    actualSeconds: actual,
    startedAt: new Date(snapshot.startedAt),
    endedAt: new Date(now),
  });
}

async function validateTask(
  db: Database,
  taskId: string,
  options: { allowCompleted?: boolean } = {},
) {
  const task = await getTask(db, taskId);
  if (!task || task.deletedAt) {
    throw new Error("That task no longer exists");
  }
  if (task.completedAt && !options.allowCompleted) {
    throw new Error("That task is already complete");
  }
  return task;
}

export async function loadTimerPayload(): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  return buildPayload(db, snapshot, settings, now);
}

export async function startTimer(input: {
  mode: TimerMode;
  taskId: string | null;
}): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status === "running") {
    throw new Error("The timer is already running");
  }
  if (snapshot.status === "paused") {
    throw new Error("Resume or end the paused session first");
  }

  let base = snapshot;
  if (base.status === "finished") {
    const machine = hydrate(base, settings);
    const task = base.taskId ? await getTask(db, base.taskId) : null;
    if (base.mode === "focus") {
      await logFocusSession(
        db,
        base,
        task?.projectId ?? null,
        "completed",
        actualSecondsForFinalize(machine, now),
        now,
      );
    }
    const nextMode = base.mode === "focus" ? nextBreakMode(machine) : "focus";
    const reset = reduceTimer(machine, {
      type: "SKIP",
      now,
      nextMode,
      nextDurationSeconds: durationForMode(nextMode, settings),
    });
    base = await saveTimerSnapshot(db, machineToSnapshot(reset));
  }

  const taskId = input.mode === "focus" ? input.taskId : (input.taskId ?? base.taskId);
  if (taskId) {
    await validateTask(db, taskId);
  }

  const machine = hydrate(base, settings);
  const started = reduceTimer(machine, {
    type: "START",
    now,
    mode: input.mode,
    durationSeconds: durationForMode(input.mode, settings),
    taskId,
    longBreakInterval: settings.longBreakInterval,
  });
  const saved = await saveTimerSnapshot(db, machineToSnapshot(started));
  return buildPayload(db, saved, settings, now);
}

export async function pauseTimer(): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status !== "running") {
    throw new Error("The timer isn't running");
  }
  const machine = reduceTimer(hydrate(snapshot, settings), { type: "PAUSE", now });
  const saved = await saveTimerSnapshot(db, machineToSnapshot(machine));
  return buildPayload(db, saved, settings, now);
}

export async function resumeTimer(): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status !== "paused") {
    throw new Error("The timer isn't paused");
  }
  const machine = reduceTimer(hydrate(snapshot, settings), { type: "RESUME", now });
  const saved = await saveTimerSnapshot(db, machineToSnapshot(machine));
  return buildPayload(db, saved, settings, now);
}

export async function finishTimer(): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status !== "running") {
    return buildPayload(db, snapshot, settings, now);
  }
  const machine = reduceTimer(hydrate(snapshot, settings), { type: "FINISH", now });
  const saved = await saveTimerSnapshot(db, machineToSnapshot(machine));
  return buildPayload(db, saved, settings, now);
}

export async function finalizeTimer(
  action: "complete" | "abandon" | "skip",
): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status === "idle") {
    throw new Error("There is no session to finish");
  }
  if (action === "complete" && snapshot.status !== "finished") {
    throw new Error("The timer hasn't finished yet");
  }

  const machine = hydrate(snapshot, settings);
  const task = snapshot.taskId ? await getTask(db, snapshot.taskId) : null;

  if (action === "complete") {
    await logFocusSession(
      db,
      snapshot,
      task?.projectId ?? null,
      "completed",
      actualSecondsForFinalize(machine, now),
      now,
    );
  } else if (action === "abandon") {
    await logFocusSession(
      db,
      snapshot,
      task?.projectId ?? null,
      "abandoned",
      elapsedSeconds(machine, now),
      now,
    );
  } else {
    await logFocusSession(
      db,
      snapshot,
      task?.projectId ?? null,
      "skipped",
      elapsedSeconds(machine, now),
      now,
    );
  }

  const nextMode =
    action === "abandon" ? "focus" : machine.mode === "focus" ? nextBreakMode(machine) : "focus";

  let saved = await saveTimerSnapshot(
    db,
    machineToSnapshot(
      reduceTimer(machine, {
        type: "SKIP",
        now,
        nextMode,
        nextDurationSeconds: durationForMode(nextMode, settings),
      }),
    ),
  );

  if (action === "complete") {
    const shouldAutoStart =
      nextMode === "focus" ? settings.autoStartFocus : settings.autoStartBreaks;
    if (shouldAutoStart) {
      const started = reduceTimer(hydrate(saved, settings), {
        type: "START",
        now,
        mode: nextMode,
        durationSeconds: durationForMode(nextMode, settings),
        taskId: saved.taskId,
        longBreakInterval: settings.longBreakInterval,
      });
      saved = await saveTimerSnapshot(db, machineToSnapshot(started));
    }
  }

  return buildPayload(db, saved, settings, now);
}

export async function resetTimer(): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  const machine = hydrate(snapshot, settings);
  const task = snapshot.taskId ? await getTask(db, snapshot.taskId) : null;

  if (snapshot.mode === "focus") {
    if (snapshot.status === "finished") {
      await logFocusSession(
        db,
        snapshot,
        task?.projectId ?? null,
        "completed",
        actualSecondsForFinalize(machine, now),
        now,
      );
    } else if (snapshot.status === "running" || snapshot.status === "paused") {
      await logFocusSession(
        db,
        snapshot,
        task?.projectId ?? null,
        "abandoned",
        elapsedSeconds(machine, now),
        now,
      );
    }
  }

  const saved = await saveTimerSnapshot(
    db,
    machineToSnapshot(reduceTimer(machine, { type: "RESET", now })),
  );
  return buildPayload(db, saved, settings, now);
}

export async function setTimerMode(mode: TimerMode): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status === "running") {
    throw new Error("Pause or finish the timer first");
  }
  if (snapshot.status === "paused") {
    throw new Error("Resume or end the paused session first");
  }

  const machine = hydrate(snapshot, settings);

  if (snapshot.status === "finished") {
    const task = snapshot.taskId ? await getTask(db, snapshot.taskId) : null;
    if (snapshot.mode === "focus") {
      await logFocusSession(
        db,
        snapshot,
        task?.projectId ?? null,
        "completed",
        actualSecondsForFinalize(machine, now),
        now,
      );
    }
    const saved = await saveTimerSnapshot(
      db,
      machineToSnapshot(
        reduceTimer(machine, {
          type: "SKIP",
          now,
          nextMode: mode,
          nextDurationSeconds: durationForMode(mode, settings),
        }),
      ),
    );
    return buildPayload(db, saved, settings, now);
  }

  const saved = await saveTimerSnapshot(
    db,
    machineToSnapshot(
      reduceTimer(machine, {
        type: "SET_MODE",
        now,
        mode,
        durationSeconds: durationForMode(mode, settings),
      }),
    ),
  );
  return buildPayload(db, saved, settings, now);
}

export async function setTimerTask(taskId: string | null): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.status === "running" || snapshot.status === "paused") {
    throw new Error("Finish the current session before switching tasks");
  }
  if (snapshot.status === "finished") {
    throw new Error("Complete or reset the session first");
  }
  if (taskId) {
    await validateTask(db, taskId);
  }
  const saved = await saveTimerSnapshot(
    db,
    machineToSnapshot(reduceTimer(hydrate(snapshot, settings), { type: "SET_TASK", taskId })),
  );
  return buildPayload(db, saved, settings, now);
}

export async function stopTimerForTask(taskId: string): Promise<TimerSnapshotPayload> {
  const { db, settings, now, snapshot } = await getContext();
  if (snapshot.taskId !== taskId) {
    return buildPayload(db, snapshot, settings, now);
  }
  const machine = hydrate(snapshot, settings);
  const task = await getTask(db, taskId);

  if (snapshot.mode === "focus") {
    if (snapshot.status === "finished") {
      await logFocusSession(
        db,
        snapshot,
        task?.projectId ?? null,
        "completed",
        actualSecondsForFinalize(machine, now),
        now,
      );
    } else if (snapshot.status === "running" || snapshot.status === "paused") {
      await logFocusSession(
        db,
        snapshot,
        task?.projectId ?? null,
        "abandoned",
        elapsedSeconds(machine, now),
        now,
      );
    }
  }

  const reset = reduceTimer(machine, {
    type: "SKIP",
    now,
    nextMode: "focus",
    nextDurationSeconds: durationForMode("focus", settings),
  });
  const saved = await saveTimerSnapshot(db, {
    ...machineToSnapshot(reset),
    taskId: null,
  });
  return buildPayload(db, saved, settings, now);
}
