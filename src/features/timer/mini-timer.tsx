"use client";

import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { m } from "motion/react";
import {
  ArrowUpRight,
  Check,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { updateSettingsAction } from "@/features/settings/actions";
import { broadcastCurrentTimer } from "@/features/settings/broadcast";
import { PipRail } from "@/features/tasks/pip-rail";
import { getDesktopBridge } from "@/lib/desktop";
import { MINI_SIZE_LABELS, MINI_SIZES, MODE_LABELS, type Settings } from "@/lib/domain";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FinishLine } from "./finish-line";
import { overrunSeconds, progress, remainingSeconds } from "./state-machine";
import { useTimerStore } from "./store";
import { useTimerActions } from "./use-timer-actions";

const dragRegion = { WebkitAppRegion: "drag" } as unknown as CSSProperties;
const noDragRegion = { WebkitAppRegion: "no-drag" } as unknown as CSSProperties;

export function MiniTimer() {
  const router = useRouter();
  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);
  const payload = useTimerStore((state) => state.payload);
  const pending = useTimerStore((state) => state.pending);
  const actions = useTimerActions();

  const [frameNow, setFrameNow] = useState(now);
  // The bridge only exists inside Electron; the server snapshot keeps SSR
  // and the first client render in agreement.
  const bridge = useSyncExternalStore(
    () => () => undefined,
    () => getDesktopBridge(),
    () => undefined,
  );
  const isMini = bridge?.isMini ?? false;

  // Glide the finish-line per animation frame while running; the shared
  // store only ticks twice a second, which would make the line step.
  useEffect(() => {
    if (machine.status !== "running") {
      return;
    }
    let raf = 0;
    const loop = () => {
      setFrameNow(Date.now() + useTimerStore.getState().offsetMs);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [machine.status]);

  // The Electron mini window is transparent; don't let the opaque body
  // background paint over it in that window only.
  useEffect(() => {
    if (!isMini) {
      return;
    }
    const previous = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "transparent";
    return () => {
      document.body.style.backgroundColor = previous;
    };
  }, [isMini]);

  const settings = payload.settings;

  // Persist a pop-up/ambience-adjacent setting immediately and push the
  // fresh payload to every window (including this one).
  const patchSettings = useCallback(async (patch: Partial<Settings>) => {
    const current = useTimerStore.getState().payload.settings;
    const result = await updateSettingsAction({ ...current, ...patch });
    if (!result.ok) {
      toast.error(result.error);
      return;
    }
    const fresh = await broadcastCurrentTimer();
    if (fresh) {
      useTimerStore.getState().apply(fresh);
    }
  }, []);

  // Push size + click-through to the Electron window whenever they change.
  useEffect(() => {
    if (bridge && isMini) {
      bridge.setMiniSize(settings.miniSize);
    }
  }, [bridge, isMini, settings.miniSize]);

  useEffect(() => {
    bridge?.setClickThrough(settings.miniClickThrough);
  }, [bridge, settings.miniClickThrough]);

  // A click-through window can't be clicked back to life; re-enable clicks
  // automatically when the session returns to idle.
  useEffect(() => {
    if (machine.status === "idle" && settings.miniClickThrough) {
      void patchSettings({ miniClickThrough: false });
    }
  }, [machine.status, settings.miniClickThrough, patchSettings]);

  const effectiveNow = machine.status === "running" ? frameNow : now;
  const remaining = remainingSeconds(machine, effectiveNow);
  const overrun = overrunSeconds(machine, effectiveNow);
  const currentProgress = progress(machine, effectiveNow);
  const finished = machine.status === "finished";
  const task = payload.task;
  const isFocus = machine.mode === "focus";
  const estimate = task?.estimatedPomodoros ?? 0;
  const completed = payload.completedPomodoros;

  const statusLabel =
    machine.status === "running"
      ? "Running"
      : machine.status === "paused"
        ? "Paused"
        : finished
          ? "Done"
          : "Ready";

  function primary() {
    if (machine.status === "running") {
      return actions.pause();
    }
    if (machine.status === "paused") {
      return actions.resume();
    }
    if (finished) {
      return actions.finalize("complete");
    }
    return actions.start(machine.mode, machine.taskId);
  }

  function close() {
    if (bridge) {
      bridge.hideMini();
    } else {
      router.push("/focus");
    }
  }

  function openMain() {
    if (bridge) {
      bridge.focusMain();
    } else {
      router.push("/focus");
    }
  }

  return (
    <div className="flex h-dvh w-full items-start justify-center">
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        data-size={settings.miniSize}
        className={cn(
          "border-hairline bg-surface shadow-float max-w-full rounded-lg border",
          settings.miniSize === "compact" && "w-[300px] p-3",
          settings.miniSize === "standard" && "w-[348px] p-3.5",
          settings.miniSize === "large" && "w-[420px] p-4",
        )}
      >
        <div style={dragRegion} className="flex items-center justify-between gap-2">
          <span className="micro-label text-muted inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                machine.status === "running"
                  ? "animate-pulse-soft bg-signal"
                  : finished
                    ? "bg-positive"
                    : "bg-muted-2",
              )}
            />
            {MODE_LABELS[machine.mode]} · {statusLabel}
          </span>
          <span style={noDragRegion} className="inline-flex items-center gap-1">
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Mini timer settings"
                  title="Mini timer settings"
                  className="h-6 w-6"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-60 p-3">
                <p className="micro-label text-muted">Window size</p>
                <div className="border-hairline bg-ground/60 mt-1.5 flex items-center gap-1 rounded-sm border p-1">
                  {MINI_SIZES.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => void patchSettings({ miniSize: size })}
                      className={cn(
                        "h-6 flex-1 rounded-xs text-[11px] font-medium transition-colors",
                        settings.miniSize === size
                          ? "bg-ink text-ground"
                          : "text-muted hover:text-ink",
                      )}
                    >
                      {MINI_SIZE_LABELS[size]}
                    </button>
                  ))}
                </div>
                <div className="mt-3 space-y-2.5">
                  <MiniToggleRow
                    label="Task name"
                    checked={settings.miniShowTask}
                    onCheckedChange={(miniShowTask) => void patchSettings({ miniShowTask })}
                  />
                  <MiniToggleRow
                    label="Estimate pips"
                    checked={settings.miniShowPips}
                    onCheckedChange={(miniShowPips) => void patchSettings({ miniShowPips })}
                    disabled={settings.miniSize === "compact"}
                  />
                  <MiniToggleRow
                    label="Click-through"
                    checked={settings.miniClickThrough}
                    onCheckedChange={(miniClickThrough) => void patchSettings({ miniClickThrough })}
                    disabled={!bridge}
                  />
                </div>
                <p className="text-muted-2 mt-2.5 text-[10px] leading-relaxed">
                  {bridge
                    ? "Click-through ignores mouse clicks. Press Ctrl+Alt+M anywhere to toggle it back."
                    : "Size and display options apply here; click-through needs the desktop app."}
                </p>
              </PopoverContent>
            </Popover>
            <Button
              size="icon"
              variant="ghost"
              onClick={openMain}
              aria-label="Open Pomo"
              className="h-6 w-6"
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Button>
            {bridge ? (
              <Button
                size="icon"
                variant="ghost"
                onClick={close}
                aria-label="Hide mini timer"
                className="h-6 w-6"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            ) : null}
          </span>
        </div>

        <div style={dragRegion} className="mt-1 flex items-baseline justify-between gap-3">
          <span
            className={cn(
              "timer-digits text-ink leading-none",
              settings.miniSize === "compact" && "text-[30px]",
              settings.miniSize === "standard" && "text-[38px]",
              settings.miniSize === "large" && "text-[48px]",
            )}
          >
            {finished ? `+${formatClock(overrun)}` : formatClock(remaining)}
          </span>
          {settings.miniShowTask ? (
            <span className="text-muted min-w-0 truncate text-[11px]">
              {task ? task.title : "No task linked"}
            </span>
          ) : null}
        </div>

        <div style={dragRegion}>
          <FinishLine
            progress={finished ? 1 : currentProgress}
            finished={finished}
            paused={machine.status === "paused"}
            className="mt-1 mr-3"
          />
        </div>

        {isFocus && estimate > 0 && settings.miniShowPips && settings.miniSize !== "compact" ? (
          <div style={dragRegion}>
            <PipRail
              estimate={estimate}
              completed={completed}
              currentProgress={finished ? 1 : currentProgress}
              size="xs"
              className="mt-1"
            />
          </div>
        ) : null}

        <div style={noDragRegion} className="mt-2.5 flex items-center gap-1.5">
          <Button
            size="sm"
            variant="primary"
            className="flex-1"
            onClick={() => void primary()}
            disabled={pending}
          >
            {machine.status === "running" ? (
              <Pause className="h-3.5 w-3.5" />
            ) : finished ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {machine.status === "running"
              ? "Pause"
              : machine.status === "paused"
                ? "Resume"
                : finished
                  ? "Complete"
                  : isFocus
                    ? "Start focus"
                    : "Start break"}
          </Button>
          {machine.status !== "idle" ? (
            <>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void actions.finalize("skip")}
                disabled={pending}
                aria-label="Skip session"
                title="Skip"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void actions.reset()}
                disabled={pending}
                aria-label="Reset session"
                title="Reset"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : null}
        </div>
      </m.div>
    </div>
  );
}

function MiniToggleRow({
  label,
  checked,
  onCheckedChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink text-[12px] font-medium">{label}</span>
      <Switch
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        aria-label={label}
      />
    </div>
  );
}
