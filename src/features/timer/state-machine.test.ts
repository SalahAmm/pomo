import { describe, expect, it } from "vitest";
import {
  actualSecondsForFinalize,
  initialTimerState,
  machineToSnapshot,
  nextBreakMode,
  overrunSeconds,
  reduceTimer,
  remainingSeconds,
  type TimerMachineState,
} from "./state-machine";

const T0 = 1_700_000_000_000;

function startFocus(state = initialTimerState()): TimerMachineState {
  return reduceTimer(state, {
    type: "START",
    now: T0,
    mode: "focus",
    durationSeconds: 1500,
    taskId: "task-1",
    longBreakInterval: 4,
  });
}

describe("timer state machine", () => {
  it("starts, pauses, resumes, and keeps honest remaining time", () => {
    let state = startFocus();
    expect(state.status).toBe("running");
    expect(remainingSeconds(state, T0)).toBe(1500);

    state = reduceTimer(state, { type: "PAUSE", now: T0 + 600_000 });
    expect(state.status).toBe("paused");
    expect(state.accumulatedSeconds).toBe(600);
    expect(remainingSeconds(state, T0 + 600_000)).toBe(900);

    state = reduceTimer(state, { type: "RESUME", now: T0 + 700_000 });
    expect(state.status).toBe("running");
    expect(state.endsAtMs).toBe(T0 + 700_000 + 900_000);
    expect(remainingSeconds(state, T0 + 700_000)).toBe(900);
    expect(remainingSeconds(state, T0 + 1_000_000)).toBe(600);
  });

  it("finishes at zero, increments the cycle, and counts overrun", () => {
    let state = startFocus();
    state = reduceTimer(state, { type: "FINISH", now: T0 + 1_500_000 });
    expect(state.status).toBe("finished");
    expect(state.completedFocusCount).toBe(1);
    expect(state.cyclePosition).toBe(1);
    expect(overrunSeconds(state, T0 + 1_560_000)).toBe(60);
    expect(actualSecondsForFinalize(state, T0 + 1_560_000)).toBe(1560);
    expect(nextBreakMode(state)).toBe("shortBreak");
  });

  it("does not finish early", () => {
    const state = startFocus();
    const early = reduceTimer(state, { type: "FINISH", now: T0 + 60_000 });
    expect(early.status).toBe("running");
  });

  it("routes to a long break after the fourth focus interval", () => {
    let state = initialTimerState("focus", 1500, 4);
    for (let index = 0; index < 4; index += 1) {
      state = reduceTimer(state, {
        type: "START",
        now: T0 + index * 2_000_000,
        mode: "focus",
        durationSeconds: 1500,
        taskId: null,
        longBreakInterval: 4,
      });
      state = reduceTimer(state, { type: "FINISH", now: T0 + index * 2_000_000 + 1_500_000 });
      state = reduceTimer(state, { type: "RESET", now: T0 + index * 2_000_000 + 1_500_000 });
    }
    expect(state.completedFocusCount).toBe(4);
    expect(state.cyclePosition).toBe(4);
    expect(nextBreakMode(state)).toBe("longBreak");

    state = reduceTimer(state, {
      type: "SET_MODE",
      now: T0 + 9_000_000,
      mode: "longBreak",
      durationSeconds: 900,
    });
    state = reduceTimer(state, {
      type: "START",
      now: T0 + 9_000_000,
      mode: "longBreak",
      durationSeconds: 900,
      taskId: null,
      longBreakInterval: 4,
    });
    state = reduceTimer(state, { type: "FINISH", now: T0 + 9_900_000 });
    state = reduceTimer(state, {
      type: "SKIP",
      now: T0 + 9_900_000,
      nextMode: "focus",
      nextDurationSeconds: 1500,
    });
    expect(state.cyclePosition).toBe(0);
    expect(state.mode).toBe("focus");
  });

  it("skips to the next interval without incrementing the cycle", () => {
    let state = startFocus();
    state = reduceTimer(state, { type: "PAUSE", now: T0 + 300_000 });
    state = reduceTimer(state, {
      type: "SKIP",
      now: T0 + 300_000,
      nextMode: "shortBreak",
      nextDurationSeconds: 300,
    });
    expect(state.status).toBe("idle");
    expect(state.mode).toBe("shortBreak");
    expect(state.durationSeconds).toBe(300);
    expect(state.cyclePosition).toBe(0);
    expect(state.completedFocusCount).toBe(0);
  });

  it("does not switch mode or task while running", () => {
    const state = startFocus();
    expect(
      reduceTimer(state, {
        type: "SET_MODE",
        now: T0 + 10_000,
        mode: "shortBreak",
        durationSeconds: 300,
      }).mode,
    ).toBe("focus");
    expect(reduceTimer(state, { type: "SET_TASK", taskId: "task-2" }).taskId).toBe("task-1");
  });

  it("round-trips through a persisted snapshot", () => {
    let state = startFocus();
    state = reduceTimer(state, { type: "PAUSE", now: T0 + 120_000 });
    const snapshot = machineToSnapshot(state);
    const hydrated = reduceTimer(initialTimerState(), {
      type: "HYDRATE",
      snapshot,
      longBreakInterval: 4,
    });
    expect(hydrated).toEqual(state);
  });
});
