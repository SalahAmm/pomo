"use client";

import { useCallback, useMemo } from "react";
import { toast } from "sonner";
import { dispatchFocusCompleted } from "@/features/streak/moment-event";
import type { ActionResult } from "@/lib/action-result";
import { primeAudio } from "@/lib/chime";
import { getDesktopBridge } from "@/lib/desktop";
import { durationForMode, type TimerMode, type TimerSnapshotPayload } from "@/lib/domain";
import * as timerActions from "./actions";
import { reduceTimer } from "./state-machine";
import { useTimerStore } from "./store";
import { broadcastTimerPayload } from "./sync";

type FinalizeAction = "complete" | "abandon" | "skip";

async function perform(
  optimistic: (() => void) | null,
  request: () => Promise<ActionResult<TimerSnapshotPayload>>,
): Promise<boolean> {
  const store = useTimerStore.getState();
  if (store.pending) {
    return false;
  }
  const previous = store.payload;
  store.setPending(true);
  store.setError(null);
  optimistic?.();
  try {
    const result = await request();
    if (result.ok) {
      store.apply(result.data);
      broadcastTimerPayload(result.data);
      return true;
    }
    store.hydrate(previous);
    store.setError(result.error);
    toast.error(result.error);
    return false;
  } catch (error) {
    store.hydrate(previous);
    const message = error instanceof Error ? error.message : "Something went wrong";
    store.setError(message);
    toast.error(message);
    return false;
  } finally {
    store.setPending(false);
  }
}

export function useTimerActions() {
  const start = useCallback(async (mode: TimerMode, taskId: string | null) => {
    primeAudio();
    const store = useTimerStore.getState();
    const machine = store.machine;
    const settings = store.payload.settings;
    const now = Date.now() + store.offsetMs;
    const nextTaskId = mode === "focus" ? taskId : (taskId ?? machine.taskId);
    const ok = await perform(
      () => {
        useTimerStore.getState().setMachine(
          reduceTimer(machine, {
            type: "START",
            now,
            mode,
            durationSeconds: durationForMode(mode, settings),
            taskId: nextTaskId,
            longBreakInterval: settings.longBreakInterval,
          }),
        );
      },
      () => timerActions.startTimerAction({ mode, taskId }),
    );
    if (ok && settings.popOutOnStart) {
      getDesktopBridge()?.showMini();
    }
    return ok;
  }, []);

  const pause = useCallback(() => {
    const store = useTimerStore.getState();
    const machine = store.machine;
    const now = Date.now() + store.offsetMs;
    return perform(
      () => {
        useTimerStore.getState().setMachine(reduceTimer(machine, { type: "PAUSE", now }));
      },
      () => timerActions.pauseTimerAction(),
    );
  }, []);

  const resume = useCallback(async () => {
    const store = useTimerStore.getState();
    const machine = store.machine;
    const now = Date.now() + store.offsetMs;
    const popOutOnStart = store.payload.settings.popOutOnStart;
    const ok = await perform(
      () => {
        useTimerStore.getState().setMachine(reduceTimer(machine, { type: "RESUME", now }));
      },
      () => timerActions.resumeTimerAction(),
    );
    if (ok && popOutOnStart) {
      getDesktopBridge()?.showMini();
    }
    return ok;
  }, []);

  const finish = useCallback(() => {
    const store = useTimerStore.getState();
    const machine = store.machine;
    const now = Date.now() + store.offsetMs;
    return perform(
      () => {
        useTimerStore.getState().setMachine(reduceTimer(machine, { type: "FINISH", now }));
      },
      () => timerActions.finishTimerAction(),
    );
  }, []);

  const reset = useCallback(() => {
    return perform(null, () => timerActions.resetTimerAction());
  }, []);

  const finalize = useCallback(async (action: FinalizeAction) => {
    const machine = useTimerStore.getState().machine;
    const ok = await perform(null, () => timerActions.finalizeTimerAction({ action }));
    if (ok && action === "complete" && machine.mode === "focus" && machine.sessionStartedAtMs) {
      dispatchFocusCompleted({
        startedAt: new Date(machine.sessionStartedAtMs).toISOString(),
        mode: machine.mode,
      });
    }
    return ok;
  }, []);

  const setMode = useCallback((mode: TimerMode) => {
    return perform(null, () => timerActions.setTimerModeAction({ mode }));
  }, []);

  const setTask = useCallback((taskId: string | null) => {
    return perform(null, () => timerActions.setTimerTaskAction({ taskId }));
  }, []);

  return useMemo(
    () => ({ start, pause, resume, finish, reset, finalize, setMode, setTask }),
    [start, pause, resume, finish, reset, finalize, setMode, setTask],
  );
}

export type TimerActions = ReturnType<typeof useTimerActions>;
