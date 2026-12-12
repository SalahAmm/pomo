"use client";

import { useEffect, useRef } from "react";
import { loadTimerAction } from "./actions";
import { activeAmbientPreset, startAmbient, stopAmbient } from "@/lib/ambient";
import { playSound } from "@/lib/chime";
import { getDesktopBridge, isMiniWindow } from "@/lib/desktop";
import { isBreak, MODE_LABELS, type TimerSnapshotPayload } from "@/lib/domain";
import { updateSettingsAction } from "@/features/settings/actions";
import { broadcastCurrentTimer } from "@/features/settings/broadcast";
import { formatClock } from "@/lib/format";
import { remainingSeconds } from "./state-machine";
import { useTimerStore } from "./store";
import { subscribeTimerPayload } from "./sync";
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

  // Keep the main and mini windows (and any other tabs) on the same payload:
  // another window broadcasts after each successful server action.
  useEffect(() => {
    return subscribeTimerPayload((payload) => {
      const store = useTimerStore.getState();
      if (!store.pending) {
        store.apply(payload);
      }
    });
  }, []);

  // The global click-through shortcut (Electron main) asks renderers to
  // persist the new value so every window and the next launch agree.
  useEffect(() => {
    const bridge = getDesktopBridge();
    if (!bridge?.onClickThroughChanged) {
      return;
    }
    return bridge.onClickThroughChanged((enabled) => {
      const store = useTimerStore.getState();
      if (store.payload.settings.miniClickThrough === enabled) {
        return;
      }
      void (async () => {
        const result = await updateSettingsAction({
          ...store.payload.settings,
          miniClickThrough: enabled,
        });
        if (!result.ok) {
          return;
        }
        const fresh = await broadcastCurrentTimer();
        if (fresh) {
          useTimerStore.getState().apply(fresh);
        }
      })();
    });
  }, []);

  // Safety net for a missed broadcast: refetch from the server on focus.
  useEffect(() => {
    function onFocus() {
      const store = useTimerStore.getState();
      if (store.pending) {
        return;
      }
      void loadTimerAction().then((result) => {
        if (result.ok && !useTimerStore.getState().pending) {
          useTimerStore.getState().apply(result.data);
        }
      });
    }
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  // Return to idle (after finalize/reset/skip) dismisses the pop-out.
  const previousStatus = useRef(machine.status);
  useEffect(() => {
    if (previousStatus.current !== "idle" && machine.status === "idle") {
      getDesktopBridge()?.hideMini();
    }
    previousStatus.current = machine.status;
  }, [machine.status]);

  // Ambient sound follows the session in the main window only (the mini
  // window stays silent, like the chime): fade in while running, out on
  // pause/finish; breaks only when the setting allows.
  useEffect(() => {
    if (isMiniWindow()) {
      return;
    }
    const inBreak = machine.mode !== "focus";
    const shouldPlay =
      settings.soundEnabled &&
      settings.ambientPreset !== "none" &&
      machine.status === "running" &&
      (!inBreak || settings.ambientDuringBreaks);
    if (shouldPlay) {
      startAmbient(settings.ambientPreset, settings.ambientVolume);
    } else if (activeAmbientPreset() !== "none") {
      stopAmbient();
    }
  }, [
    machine.mode,
    machine.status,
    settings.ambientDuringBreaks,
    settings.ambientPreset,
    settings.ambientVolume,
    settings.soundEnabled,
  ]);

  useEffect(() => {
    return () => stopAmbient();
  }, []);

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
    // Only the main window plays the chime; the mini window stays silent so
    // the two Electron windows never double-ring.
    if (isMiniWindow()) {
      return;
    }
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
