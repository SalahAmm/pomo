"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatDueDate } from "@/lib/dates";
import type { TaskWithMeta } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { PipRail } from "@/features/tasks/pip-rail";

export function FocusTaskPicker({
  open,
  onOpenChange,
  tasks,
  today,
  activeTaskId,
  allowClear,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: TaskWithMeta[];
  today: string;
  activeTaskId: string | null;
  allowClear: boolean;
  onSelect: (task: TaskWithMeta | null) => void;
}) {
  const [query, setQuery] = useState("");

  const needle = query.trim().toLowerCase();
  const filtered = needle
    ? tasks.filter(
        (task) =>
          task.title.toLowerCase().includes(needle) ||
          (task.project?.name.toLowerCase().includes(needle) ?? false),
      )
    : tasks;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(94vw,560px)] overflow-hidden p-0">
        <DialogHeader className="border-hairline border-b px-5 py-4">
          <DialogTitle>Link a task</DialogTitle>
          <DialogDescription>
            Focus sessions fill the pips of the task you choose.
          </DialogDescription>
        </DialogHeader>

        <div className="border-hairline border-b px-4 py-3">
          <div className="relative">
            <Search className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
            <Input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search tasks or projects…"
              className="pl-9"
              aria-label="Search tasks"
            />
          </div>
        </div>

        <div className="max-h-[50vh] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="text-muted px-3 py-8 text-center text-[13px]">
              {tasks.length === 0
                ? "No open tasks yet. Add one from Tasks."
                : "No tasks match that search."}
            </p>
          ) : (
            filtered.map((task) => {
              const due = formatDueDate(task.dueDate, today, task.dueTime);
              const active = task.id === activeTaskId;
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onSelect(task)}
                  className={cn(
                    "hover:bg-surface-2 flex w-full items-center gap-3 rounded-sm px-3 py-2.5 text-left transition-colors",
                    active && "bg-signal-soft/30 hover:bg-signal-soft/40",
                  )}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: task.project?.color ?? "#6E6E68" }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="text-ink block truncate text-[13px] font-medium">
                      {task.title}
                    </span>
                    <span className="text-muted mt-0.5 block truncate text-[11px]">
                      {task.project?.name ?? "Inbox"} · {due.label}
                      {task.estimatedPomodoros > 0
                        ? ` · ${task.completedPomodoros}/${task.estimatedPomodoros} poms`
                        : ""}
                    </span>
                  </span>
                  {task.estimatedPomodoros > 0 ? (
                    <PipRail
                      estimate={task.estimatedPomodoros}
                      completed={task.completedPomodoros}
                      size="xs"
                      className="shrink-0"
                    />
                  ) : null}
                </button>
              );
            })
          )}
        </div>

        <DialogFooter className="border-hairline border-t px-4 py-3">
          {allowClear ? (
            <Button variant="ghost" onClick={() => onSelect(null)}>
              No task
            </Button>
          ) : null}
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
