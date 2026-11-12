"use client";

import { create } from "zustand";
import { DEFAULT_SETTINGS, type TimerSnapshotPayload } from "@/lib/domain";
import { initialTimerState, reduceTimer, type TimerMachineState } from "./state-machine";

const fallbackPayload: TimerSnapshotPayload = {
  timer: {
    mode: "focus",
    status: "idle",
    taskId: null,
    durationSeconds: 1500,
    startedAt: null,
    endsAt: null,
    accumulatedSeconds: 0,
    completedFocusCount: 0,
    cyclePosition: 0,
  },
  task: null,
  project: null,
  settings: DEFAULT_SETTINGS,
  serverNow: new Date().toISOString(),
  completedPomodoros: 0,
};

function machineFromPayload(payload: TimerSnapshotPayload): TimerMachineState {
  return reduceTimer(
    initialTimerState(
      payload.timer.mode,
      payload.timer.durationSeconds,
      payload.settings.longBreakInterval,
    ),
    {
      type: "HYDRATE",
      snapshot: payload.timer,
      longBreakInterval: payload.settings.longBreakInterval,
    },
  );
}

interface TimerStore {
  payload: TimerSnapshotPayload;
  machine: TimerMachineState;
  now: number;
  offsetMs: number;
  pending: boolean;
  error: string | null;
  hydrate: (payload: TimerSnapshotPayload) => void;
  apply: (payload: TimerSnapshotPayload) => void;
  tick: (now: number) => void;
  setMachine: (machine: TimerMachineState) => void;
  setPending: (pending: boolean) => void;
  setError: (error: string | null) => void;
}

export const useTimerStore = create<TimerStore>((set) => ({
  payload: fallbackPayload,
  machine: initialTimerState(),
  now: Date.now(),
  offsetMs: 0,
  pending: false,
  error: null,
  hydrate: (payload) => {
    const serverNow = Date.parse(payload.serverNow);
    set({
      payload,
      machine: machineFromPayload(payload),
      now: serverNow,
      offsetMs: serverNow - Date.now(),
      error: null,
    });
  },
  apply: (payload) => {
    const serverNow = Date.parse(payload.serverNow);
    set({
      payload,
      machine: machineFromPayload(payload),
      now: serverNow,
      offsetMs: serverNow - Date.now(),
    });
  },
  tick: (now) => set({ now }),
  setMachine: (machine) => set({ machine }),
  setPending: (pending) => set({ pending }),
  setError: (error) => set({ error }),
}));
