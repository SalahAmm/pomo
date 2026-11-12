"use client";

import { useEffect, useRef } from "react";
import { playSound } from "@/lib/chime";
import { isBreak, MODE_LABELS, type TimerSnapshotPayload } from "@/lib/domain";
import { formatClock } from "@/lib/format";
import { remainingSeconds } from "./state-machine";
import { useTimerStore } from "./store";
import { useTimerActions } from "./use-timer-actions";

type WakeLockSentinelLike = { release: () => Promise<void> };

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export function TimerProvider({
  initial,
  children,
}: {
  initial: TimerSnapshotPayload;
  children: React.ReactNode;
}) {
  const hydrate = useTimerStore((state) => state.hydrate);
  const tick = useTimerStore((state) => state.tick);
  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);
  const settings = useTimerStore((state) => state.payload.settings);
  const actions = useTimerActions();

  const finishingRef = useRef(false);
  const wasRunning = useRef(false);
  const chimePlayed = useRef(false);

  useEffect(() => {
    hydrate(initial);
  }, [initial, hydrate]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      tick(Date.now() + useTimerStore.getState().offsetMs);
    }, 500);
    return () => window.clearInterval(interval);
  }, [tick]);

  useEffect(() => {
    if (
      machine.status === "running" &&
      remainingSeconds(machine, now) <= 0 &&
      !finishingRef.current
    ) {
      finishingRef.current = true;
      void actions.finish().finally(() => {
        finishingRef.current = false;
      });
    }
  }, [machine, now, actions]);

  useEffect(() => {
    const running = machine.status === "running";
    if (
      wasRunning.current &&
      !running &&
      machine.status === "finished" &&
      settings.soundEnabled &&
      !chimePlayed.current
    ) {
      chimePlayed.current = true;
      const sound = isBreak(machine.mode) ? settings.breakEndSound : settings.focusEndSound;
      playSound(sound, settings.soundVolume);
    }
    if (running) {
      chimePlayed.current = false;
    }
    wasRunning.current = running;
  }, [
    machine.mode,
    machine.status,
    settings.breakEndSound,
    settings.focusEndSound,
    settings.soundEnabled,
    settings.soundVolume,
  ]);

  useEffect(() => {
    if (machine.status === "running") {
      document.title = `${formatClock(remainingSeconds(machine, now))} · ${MODE_LABELS[machine.mode]} · Pomo`;
    } else if (machine.status === "paused") {
      document.title = `Paused · ${MODE_LABELS[machine.mode]} · Pomo`;
    } else if (machine.status === "finished") {
      document.title = `Done · ${MODE_LABELS[machine.mode]} · Pomo`;
    } else {
      document.title = "Pomo";
    }
  }, [machine, now]);

  useEffect(() => {
    if (machine.status !== "running") {
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: "screen") => Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) {
      return;
    }
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;
    void nav.wakeLock
      .request("screen")
      .then((lock) => {
        if (cancelled) {
          void lock.release();
        } else {
          sentinel = lock;
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      void sentinel?.release();
    };
  }, [machine.status]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) {
        return;
      }
      if (isTypingTarget(event.target)) {
        return;
      }
      const state = useTimerStore.getState();
      const current = state.machine;
      const key = event.key.toLowerCase();

      if (key === " ") {
        event.preventDefault();
        if (current.status === "idle") {
          void actions.start(current.mode, current.taskId);
        } else if (current.status === "running") {
          void actions.pause();
        } else if (current.status === "paused") {
          void actions.resume();
        } else {
          void actions.finalize("complete");
        }
        return;
      }

      if (key === "c") {
        if (current.status === "finished") {
          void actions.finalize("complete");
        }
        return;
      }

      if (key === "s") {
        if (current.status !== "idle") {
          void actions.finalize("skip");
        }
        return;
      }

      if (key === "r") {
        if (current.status !== "idle") {
          void actions.reset();
        }
        return;
      }

      if (key === "1") {
        void actions.setMode("focus");
        return;
      }
      if (key === "2") {
        void actions.setMode("shortBreak");
        return;
      }
      if (key === "3") {
        void actions.setMode("longBreak");
        return;
      }

      if (key === "t") {
        window.dispatchEvent(new CustomEvent("pomo:pick-task"));
        return;
      }

      if (key === "f") {
        if (document.fullscreenElement) {
          void document.exitFullscreen();
        } else {
          void document.documentElement.requestFullscreen().catch(() => undefined);
        }
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [actions]);

  return (
    <>
      {children}
      <span className="sr-only" role="status" aria-live="polite">
        {machine.status === "running"
          ? `${MODE_LABELS[machine.mode]} timer running`
          : machine.status === "paused"
            ? `${MODE_LABELS[machine.mode]} timer paused`
            : machine.status === "finished"
              ? `${MODE_LABELS[machine.mode]} timer finished`
              : `${MODE_LABELS[machine.mode]} timer ready`}
      </span>
    </>
  );
}
