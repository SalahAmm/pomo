import {
  nextModeForCycle,
  type TimerMode,
  type TimerSnapshot,
  type TimerStatus,
} from "@/lib/domain";
import { clamp } from "@/lib/format";

export interface TimerMachineState {
  mode: TimerMode;
  status: TimerStatus;
  taskId: string | null;
  durationSeconds: number;
  sessionStartedAtMs: number | null;
  endsAtMs: number | null;
  accumulatedSeconds: number;
  completedFocusCount: number;
  cyclePosition: number;
  longBreakInterval: number;
}

export type TimerEvent =
  | {
      type: "START";
      now: number;
      mode: TimerMode;
      durationSeconds: number;
      taskId: string | null;
      longBreakInterval: number;
    }
  | { type: "PAUSE"; now: number }
  | { type: "RESUME"; now: number }
  | { type: "FINISH"; now: number }
  | { type: "RESET"; now: number }
  | {
      type: "SKIP";
      now: number;
      nextMode: TimerMode;
      nextDurationSeconds: number;
    }
  | { type: "SET_MODE"; now: number; mode: TimerMode; durationSeconds: number }
  | { type: "SET_TASK"; taskId: string | null }
  | { type: "HYDRATE"; snapshot: TimerSnapshot; longBreakInterval: number };

export function initialTimerState(
  mode: TimerMode = "focus",
  durationSeconds = 1500,
  longBreakInterval = 4,
): TimerMachineState {
  return {
    mode,
    status: "idle",
    taskId: null,
    durationSeconds,
    sessionStartedAtMs: null,
    endsAtMs: null,
    accumulatedSeconds: 0,
    completedFocusCount: 0,
    cyclePosition: 0,
    longBreakInterval,
  };
}

function segmentStartMs(state: TimerMachineState): number {
  if (!state.endsAtMs) {
    return 0;
  }
  return state.endsAtMs - (state.durationSeconds - state.accumulatedSeconds) * 1000;
}

export function elapsedSeconds(state: TimerMachineState, now: number): number {
  switch (state.status) {
    case "idle":
      return 0;
    case "paused":
      return state.accumulatedSeconds;
    case "finished":
      return state.durationSeconds;
    case "running": {
      const segment = Math.max(0, (now - segmentStartMs(state)) / 1000);
      return state.accumulatedSeconds + segment;
    }
  }
}

export function remainingSeconds(state: TimerMachineState, now: number): number {
  if (state.status === "idle") {
    return state.durationSeconds;
  }
  if (state.status === "finished") {
    return 0;
  }
  return Math.max(0, state.durationSeconds - elapsedSeconds(state, now));
}

export function overrunSeconds(state: TimerMachineState, now: number): number {
  if (!state.endsAtMs) {
    return 0;
  }
  if (state.status === "finished") {
    return Math.max(0, (now - state.endsAtMs) / 1000);
  }
  if (state.status === "running" && remainingSeconds(state, now) <= 0) {
    return Math.max(0, (now - state.endsAtMs) / 1000);
  }
  return 0;
}

export function progress(state: TimerMachineState, now: number): number {
  if (state.durationSeconds <= 0) {
    return 1;
  }
  return clamp(elapsedSeconds(state, now) / state.durationSeconds, 0, 1);
}

export function actualSecondsForFinalize(state: TimerMachineState, now: number): number {
  if (state.status === "finished") {
    return Math.round(state.durationSeconds + overrunSeconds(state, now));
  }
  return Math.round(elapsedSeconds(state, now));
}

export function nextBreakMode(state: TimerMachineState): TimerMode {
  return nextModeForCycle(state.cyclePosition, state.longBreakInterval);
}

export function reduceTimer(state: TimerMachineState, event: TimerEvent): TimerMachineState {
  switch (event.type) {
    case "START": {
      if (event.durationSeconds <= 0) {
        return state;
      }
      return {
        ...state,
        mode: event.mode,
        status: "running",
        taskId: event.taskId,
        durationSeconds: event.durationSeconds,
        sessionStartedAtMs: event.now,
        endsAtMs: event.now + event.durationSeconds * 1000,
        accumulatedSeconds: 0,
        longBreakInterval: event.longBreakInterval,
      };
    }
    case "PAUSE": {
      if (state.status !== "running" || !state.endsAtMs) {
        return state;
      }
      if (event.now >= state.endsAtMs) {
        return reduceTimer(state, { type: "FINISH", now: event.now });
      }
      return {
        ...state,
        status: "paused",
        accumulatedSeconds: clamp(elapsedSeconds(state, event.now), 0, state.durationSeconds),
        endsAtMs: null,
      };
    }
    case "RESUME": {
      if (state.status !== "paused") {
        return state;
      }
      const remaining = state.durationSeconds - state.accumulatedSeconds;
      if (remaining <= 0) {
        return reduceTimer(state, { type: "FINISH", now: event.now });
      }
      return {
        ...state,
        status: "running",
        endsAtMs: event.now + remaining * 1000,
      };
    }
    case "FINISH": {
      if (state.status === "finished") {
        return state;
      }
      if (state.status !== "running" && state.status !== "paused") {
        return state;
      }
      if (elapsedSeconds(state, event.now) + 0.5 < state.durationSeconds) {
        return state;
      }
      const endsAt = state.endsAtMs ?? event.now;
      const completedFocusCount =
        state.mode === "focus" ? state.completedFocusCount + 1 : state.completedFocusCount;
      const cyclePosition =
        state.mode === "focus"
          ? Math.min(state.cyclePosition + 1, Math.max(2, state.longBreakInterval))
          : state.cyclePosition;
      return {
        ...state,
        status: "finished",
        accumulatedSeconds: state.durationSeconds,
        endsAtMs: endsAt,
        completedFocusCount,
        cyclePosition,
      };
    }
    case "RESET": {
      return {
        ...state,
        status: "idle",
        sessionStartedAtMs: null,
        endsAtMs: null,
        accumulatedSeconds: 0,
      };
    }
    case "SKIP": {
      return {
        ...state,
        status: "idle",
        mode: event.nextMode,
        durationSeconds: event.nextDurationSeconds,
        sessionStartedAtMs: null,
        endsAtMs: null,
        accumulatedSeconds: 0,
        cyclePosition: state.mode === "longBreak" ? 0 : state.cyclePosition,
      };
    }
    case "SET_MODE": {
      if (state.status === "running") {
        return state;
      }
      return {
        ...state,
        mode: event.mode,
        durationSeconds: event.durationSeconds,
        status: "idle",
        sessionStartedAtMs: null,
        endsAtMs: null,
        accumulatedSeconds: 0,
      };
    }
    case "SET_TASK": {
      if (state.status === "running") {
        return state;
      }
      return { ...state, taskId: event.taskId };
    }
    case "HYDRATE": {
      const snapshot = event.snapshot;
      return {
        mode: snapshot.mode,
        status: snapshot.status,
        taskId: snapshot.taskId,
        durationSeconds: snapshot.durationSeconds,
        sessionStartedAtMs: snapshot.startedAt ? new Date(snapshot.startedAt).getTime() : null,
        endsAtMs: snapshot.endsAt ? new Date(snapshot.endsAt).getTime() : null,
        accumulatedSeconds: snapshot.accumulatedSeconds,
        completedFocusCount: snapshot.completedFocusCount,
        cyclePosition: snapshot.cyclePosition,
        longBreakInterval: event.longBreakInterval,
      };
    }
  }
}

export function machineToSnapshot(state: TimerMachineState): TimerSnapshot {
  return {
    mode: state.mode,
    status: state.status,
    taskId: state.taskId,
    durationSeconds: state.durationSeconds,
    startedAt: state.sessionStartedAtMs ? new Date(state.sessionStartedAtMs).toISOString() : null,
    endsAt: state.endsAtMs ? new Date(state.endsAtMs).toISOString() : null,
    accumulatedSeconds: Math.round(state.accumulatedSeconds),
    completedFocusCount: state.completedFocusCount,
    cyclePosition: state.cyclePosition,
  };
}
