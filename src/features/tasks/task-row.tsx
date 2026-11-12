"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, ListChecks, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { progress } from "@/features/timer/state-machine";
import { useTimerStore } from "@/features/timer/store";
import { formatDueDate } from "@/lib/dates";
import type { TaskWithMeta } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { deleteTaskAction, toggleTaskAction } from "./actions";
import { PipRail } from "./pip-rail";
import { StartFocusButton } from "./start-focus-button";
import { useTaskEditor } from "./task-editor-provider";

const dueToneClasses = {
  neutral: "text-muted",
  today: "text-signal-ink",
  overdue: "text-signal-ink",
  future: "text-muted",
} as const;

export interface TaskRowProps {
  task: TaskWithMeta;
  today: string;
  showProject?: boolean;
  showDue?: boolean;
  className?: string;
}

export function TaskRow({
  task,
  today,
  showProject = true,
  showDue = true,
  className,
}: TaskRowProps) {
  const router = useRouter();
  const { openEdit } = useTaskEditor();
  const [pending, startTransition] = useTransition();
  const [confirmComplete, setConfirmComplete] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);

  const isCompleted = Boolean(task.completedAt);
  const isActive =
    machine.mode === "focus" &&
    machine.taskId === task.id &&
    (machine.status === "running" || machine.status === "paused" || machine.status === "finished");
  const currentProgress = isActive
    ? machine.status === "finished"
      ? 1
      : progress(machine, now)
    : 0;

  const due = formatDueDate(task.dueDate, today, task.dueTime);
  const subtasksDone = task.subtasks.filter((subtask) => subtask.completed).length;
  const left = Math.max(0, task.estimatedPomodoros - task.completedPomodoros);

  function applyToggle(completed: boolean) {
    startTransition(async () => {
      const result = await toggleTaskAction({ id: task.id, completed });
      if (result.ok) {
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function toggle(completed: boolean) {
    if (completed && left > 0) {
      setConfirmComplete(true);
      return;
    }
    applyToggle(completed);
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteTaskAction({ id: task.id });
      if (result.ok) {
        toast.success("Task deleted");
        setConfirmDelete(false);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const activeLabel =
    machine.status === "running"
      ? "Focusing"
      : machine.status === "paused"
        ? "Paused"
        : "Ready to complete";

  return (
    <>
      <div
        className={cn(
          "group border-hairline/80 hover:bg-surface-2/30 relative flex items-start gap-3 border-b px-1 py-3.5 transition-colors",
          isActive && "bg-signal-soft/20 hover:bg-signal-soft/25",
          isCompleted && "opacity-60",
          className,
        )}
      >
        <Checkbox
          checked={isCompleted}
          onCheckedChange={(checked) => toggle(checked === true)}
          disabled={pending}
          aria-label={isCompleted ? `Reopen ${task.title}` : `Mark ${task.title} complete`}
          className="mt-0.5"
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              onClick={() => openEdit(task)}
              className="min-w-0 flex-1 text-left"
            >
              <span
                className={cn(
                  "text-ink block truncate text-[14px] leading-6 font-medium",
                  isCompleted && "text-muted line-through",
                )}
              >
                {task.title}
              </span>
            </button>

            <div className="flex shrink-0 items-center gap-0.5 opacity-100 transition-opacity focus-within:opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
              {!isCompleted ? <StartFocusButton taskId={task.id} taskTitle={task.title} /> : null}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="text-muted hover:bg-surface-2 hover:text-ink grid h-8 w-8 place-items-center rounded-sm transition-colors"
                    aria-label={`Task options for ${task.title}`}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => openEdit(task)}>
                    <Pencil className="text-muted h-4 w-4" />
                    Edit task
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={pending}
                    onSelect={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete task
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="text-muted mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px]">
            {showProject ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ backgroundColor: task.project?.color ?? "#6E6E68" }}
                />
                <span className="max-w-36 truncate">{task.project?.name ?? "Inbox"}</span>
              </span>
            ) : null}

            {showDue ? (
              <span className={cn("inline-flex items-center gap-1", dueToneClasses[due.tone])}>
                <CalendarDays className="h-3 w-3" />
                {due.label}
              </span>
            ) : null}

            {task.subtasks.length > 0 ? (
              <span className="inline-flex items-center gap-1">
                <ListChecks className="h-3 w-3" />
                {subtasksDone}/{task.subtasks.length}
              </span>
            ) : null}

            {isActive ? (
              <span className="text-signal-ink inline-flex items-center gap-1.5">
                <span className="animate-pulse-soft bg-signal h-1.5 w-1.5 rounded-full" />
                {activeLabel}
              </span>
            ) : null}

            {isCompleted ? <span>Completed</span> : null}
          </div>
        </div>

        {task.estimatedPomodoros > 0 ? (
          <PipRail
            estimate={task.estimatedPomodoros}
            completed={task.completedPomodoros}
            currentProgress={currentProgress}
            size="sm"
            className="mt-1 hidden shrink-0 sm:inline-flex"
          />
        ) : null}
      </div>

      <ConfirmDialog
        open={confirmComplete}
        onOpenChange={setConfirmComplete}
        title={`Finish with ${left} of ${task.estimatedPomodoros} left?`}
        description={
          <span>
            “{task.title}” still has {left === 1 ? "1 pomodoro" : `${left} pomodoros`} left.
            Finishing now keeps the logged focus time, but the remaining pips stay open.
          </span>
        }
        confirmLabel="Finish task"
        pending={pending}
        onConfirm={() => {
          setConfirmComplete(false);
          applyToggle(true);
        }}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this task?"
        description={
          isActive
            ? `“${task.title}” is linked to the active timer. The session will be logged and the timer reset.`
            : `“${task.title}” will be removed. Its focus sessions stay in your stats.`
        }
        confirmLabel="Delete task"
        variant="danger"
        pending={pending}
        onConfirm={remove}
      />
    </>
  );
}
