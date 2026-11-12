"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Check, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StreakMoment } from "@/features/streak/streak-moment";
import type { StreakSummary } from "@/features/streak/streak";
import { PipRail } from "@/features/tasks/pip-rail";
import { SubtaskChecklist } from "@/features/tasks/subtask-checklist";
import { useTaskEditor } from "@/features/tasks/task-editor-provider";
import { overrunSeconds, progress, remainingSeconds } from "@/features/timer/state-machine";
import { useTimerStore } from "@/features/timer/store";
import { TimerRing } from "@/features/timer/timer-ring";
import { useTimerActions } from "@/features/timer/use-timer-actions";
import { MODE_LABELS } from "@/lib/domain";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";

export function TodayTimerCard({
  streak,
  today,
  timeZone,
}: {
  streak: StreakSummary;
  today: string;
  timeZone: string;
}) {
  const router = useRouter();
  const actions = useTimerActions();
  const { openEdit } = useTaskEditor();
  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);
  const payload = useTimerStore((state) => state.payload);
  const pending = useTimerStore((state) => state.pending);

  const remaining = remainingSeconds(machine, now);
  const overrun = overrunSeconds(machine, now);
  const currentProgress = progress(machine, now);
  const task = payload.task;
  const isFocus = machine.mode === "focus";
  const estimate = task?.estimatedPomodoros ?? 0;
  const completed = payload.completedPomodoros;

  async function primary() {
    if (machine.status === "running") {
      await actions.pause();
      return;
    }
    if (machine.status === "paused") {
      await actions.resume();
      return;
    }
    if (machine.status === "finished") {
      const ok = await actions.finalize("complete");
      if (ok) {
        router.refresh();
      }
      return;
    }
    await actions.start(machine.mode, machine.taskId);
  }

  const statusLabel =
    machine.status === "running"
      ? "In progress"
      : machine.status === "paused"
        ? "Paused"
        : machine.status === "finished"
          ? "Finished"
          : "Ready";

  return (
    <section className="border-hairline bg-surface relative overflow-hidden rounded-lg border">
      <div className="border-hairline flex items-start justify-between gap-4 border-b px-5 py-4 sm:px-6">
        <div>
          <p className="micro-label text-signal-strong">{MODE_LABELS[machine.mode]}</p>
          <h2 className="text-ink mt-2 font-serif text-[28px] leading-none tracking-[-0.03em]">
            {machine.status === "idle"
              ? "Ready when you are."
              : machine.status === "finished"
                ? "Session complete."
                : "Stay with it."}
          </h2>
        </div>
        <span className="text-muted inline-flex items-center gap-1.5 pt-1 text-[10px]">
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
          {statusLabel}
        </span>
      </div>

      <StreakMoment
        streak={streak}
        today={today}
        timeZone={timeZone}
        className="mx-5 mt-4 sm:mx-6"
      />

      <div className="flex flex-col gap-6 px-5 py-6 sm:flex-row sm:items-center sm:px-6">
        <TimerRing
          progress={machine.status === "finished" ? 1 : currentProgress}
          overrun={overrun}
          className="h-40 w-40 shrink-0 self-center sm:h-44 sm:w-44"
        >
          <div className="text-center">
            <div className="timer-digits text-ink text-[40px] leading-none">
              {machine.status === "finished" ? `+${formatClock(overrun)}` : formatClock(remaining)}
            </div>
            <div className="micro-label text-muted mt-2">
              {machine.status === "finished" ? "Overrun" : "Remaining"}
            </div>
          </div>
        </TimerRing>

        <div className="min-w-0 flex-1">
          <div className="border-hairline bg-ground/60 rounded-sm border px-3.5 py-3">
            <p className="micro-label text-muted">Linked task</p>
            {task ? (
              <Link
                href="/focus"
                className="text-ink hover:text-signal-ink mt-1.5 flex items-center gap-2 text-[14px] font-medium"
              >
                <span className="truncate">{task.title}</span>
                <ArrowUpRight className="text-muted h-3.5 w-3.5 shrink-0" />
              </Link>
            ) : (
              <Link
                href="/focus"
                className="text-signal-ink mt-1.5 inline-flex text-[14px] font-medium hover:underline"
              >
                Choose a task
              </Link>
            )}
            {payload.project ? (
              <p className="text-muted mt-1 flex items-center gap-1.5 text-[11px]">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: payload.project.color }}
                />
                {payload.project.name}
              </p>
            ) : null}
          </div>

          {isFocus && task && task.subtasks.length > 0 ? (
            <SubtaskChecklist
              key={task.id}
              subtasks={task.subtasks}
              onEdit={() => openEdit(task)}
              compact
              className="mt-3"
            />
          ) : null}

          {isFocus && estimate > 0 ? (
            <div className="mt-4">
              <PipRail
                estimate={estimate}
                completed={completed}
                currentProgress={machine.status === "finished" ? 1 : currentProgress}
                size="md"
                showLabel
              />
              <p className="text-muted mt-2 text-[11px]">
                {Math.max(0, estimate - completed)} left · {completed} of {estimate} pomodoros
                filled
              </p>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button variant="primary" onClick={() => void primary()} disabled={pending}>
              {machine.status === "running" ? (
                <Pause className="h-4 w-4" />
              ) : machine.status === "finished" ? (
                <Check className="h-4 w-4" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {machine.status === "running"
                ? "Pause"
                : machine.status === "paused"
                  ? "Resume"
                  : machine.status === "finished"
                    ? "Complete session"
                    : isFocus
                      ? "Start focus"
                      : "Start break"}
            </Button>
            <Button asChild variant="secondary">
              <Link href="/focus">Open focus</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
