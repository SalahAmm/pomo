"use client";

import Link from "next/link";
import { Check, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PipRail } from "@/features/tasks/pip-rail";
import { MODE_LABELS } from "@/lib/domain";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { overrunSeconds, progress, remainingSeconds } from "./state-machine";
import { useTimerStore } from "./store";
import { useTimerActions } from "./use-timer-actions";
import { TimerRing } from "./timer-ring";

export function TimerDock() {
  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);
  const payload = useTimerStore((state) => state.payload);
  const pending = useTimerStore((state) => state.pending);
  const actions = useTimerActions();

  const remaining = remainingSeconds(machine, now);
  const overrun = overrunSeconds(machine, now);
  const currentProgress = progress(machine, now);
  const task = payload.task;
  const isFocus = machine.mode === "focus";
  const estimate = task?.estimatedPomodoros ?? 0;
  const completed = payload.completedPomodoros;

  function primary() {
    if (machine.status === "running") {
      return actions.pause();
    }
    if (machine.status === "paused") {
      return actions.resume();
    }
    if (machine.status === "finished") {
      return actions.finalize("complete");
    }
    return actions.start(machine.mode, machine.taskId);
  }

  return (
    <div className="border-hairline bg-surface shadow-dock rounded-md border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="micro-label text-muted">{MODE_LABELS[machine.mode]}</span>
        <span className="text-muted inline-flex items-center gap-1.5 text-[10px]">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              machine.status === "running"
                ? "animate-pulse-soft bg-signal"
                : machine.status === "finished"
                  ? "bg-positive"
                  : "bg-muted-2",
            )}
          />
          {machine.status === "running"
            ? "Running"
            : machine.status === "paused"
              ? "Paused"
              : machine.status === "finished"
                ? "Done"
                : "Ready"}
        </span>
      </div>

      <div className="mt-2.5 flex items-center gap-3">
        <TimerRing progress={currentProgress} overrun={overrun} className="h-11 w-11 shrink-0">
          <span className="bg-signal h-1.5 w-1.5 rounded-full" />
        </TimerRing>
        <div className="min-w-0 flex-1">
          <div className="tabular text-ink text-[25px] leading-none tracking-[-0.045em]">
            {machine.status === "finished" ? `+${formatClock(overrun)}` : formatClock(remaining)}
          </div>
          <div className="text-muted mt-1.5 truncate text-[11px]">
            {task ? task.title : "No task linked"}
          </div>
        </div>
      </div>

      {isFocus && estimate > 0 ? (
        <PipRail
          estimate={estimate}
          completed={completed}
          currentProgress={
            machine.status === "running" || machine.status === "paused"
              ? currentProgress
              : machine.status === "finished"
                ? 1
                : 0
          }
          size="xs"
          showLabel
          className="mt-2.5"
        />
      ) : null}

      <div className="mt-3 flex gap-2">
        <Button
          size="sm"
          variant="primary"
          className="flex-1"
          onClick={() => void primary()}
          disabled={pending}
        >
          {machine.status === "running" ? (
            <Pause className="h-3.5 w-3.5" />
          ) : machine.status === "finished" ? (
            <Check className="h-3.5 w-3.5" />
          ) : (
            <Play className="h-3.5 w-3.5" />
          )}
          {machine.status === "running"
            ? "Pause"
            : machine.status === "paused"
              ? "Resume"
              : machine.status === "finished"
                ? "Complete"
                : isFocus
                  ? "Start focus"
                  : "Start break"}
        </Button>
        <Button asChild size="sm" variant="secondary">
          <Link href="/focus">Open</Link>
        </Button>
      </div>
    </div>
  );
}
