"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Label, FieldHint } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { addDaysToKey } from "@/lib/dates";
import type { Project, Subtask, TaskWithMeta } from "@/lib/domain";
import { estimateTimeLabel } from "@/lib/format";
import {
  createSubtaskAction,
  createTaskAction,
  deleteSubtaskAction,
  updateSubtaskAction,
  updateTaskAction,
} from "./actions";

const ESTIMATE_PRESETS = [0, 1, 2, 3, 4, 6, 8];

export interface TaskEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskWithMeta | null;
  projects: Project[];
  today: string;
  focusMinutes: number;
  defaultProjectId?: string | null;
}

export function TaskEditorDialog({
  open,
  onOpenChange,
  task,
  projects,
  today,
  focusMinutes,
  defaultProjectId = null,
}: TaskEditorDialogProps) {
  const router = useRouter();
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [projectId, setProjectId] = useState<string | null>(
    task?.projectId ?? defaultProjectId ?? null,
  );
  const [estimate, setEstimate] = useState(task?.estimatedPomodoros ?? 0);
  const [dueDate, setDueDate] = useState<string | null>(task?.dueDate ?? null);
  const [dueTime, setDueTime] = useState<string | null>(task?.dueTime ?? null);
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [newSubtask, setNewSubtask] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [subtaskPending, setSubtaskPending] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Give the task a title");
      return;
    }
    setError(null);
    startTransition(async () => {
      const payload = {
        title: trimmed,
        notes: notes.trim(),
        projectId,
        estimatedPomodoros: Math.max(0, Math.min(20, Math.round(estimate))),
        dueDate,
        dueTime: dueDate ? dueTime : null,
      };
      const result = task
        ? await updateTaskAction({ ...payload, id: task.id })
        : await createTaskAction(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      toast.success(task ? "Task updated" : "Task added");
      onOpenChange(false);
      router.refresh();
    });
  }

  async function addSubtask() {
    if (!task) {
      return;
    }
    const trimmed = newSubtask.trim();
    if (!trimmed || subtaskPending) {
      return;
    }
    setSubtaskPending(true);
    const result = await createSubtaskAction({ taskId: task.id, title: trimmed });
    if (result.ok) {
      setSubtasks((current) => [...current, result.data]);
      setNewSubtask("");
    } else {
      toast.error(result.error);
    }
    setSubtaskPending(false);
  }

  async function toggleSubtask(subtask: Subtask, completed: boolean) {
    setSubtasks((current) =>
      current.map((item) => (item.id === subtask.id ? { ...item, completed } : item)),
    );
    const result = await updateSubtaskAction({ id: subtask.id, completed });
    if (!result.ok) {
      setSubtasks((current) =>
        current.map((item) => (item.id === subtask.id ? { ...item, completed: !completed } : item)),
      );
      toast.error(result.error);
    }
  }

  async function removeSubtask(subtask: Subtask) {
    const previous = subtasks;
    setSubtasks((current) => current.filter((item) => item.id !== subtask.id));
    const result = await deleteSubtaskAction({ id: subtask.id });
    if (!result.ok) {
      setSubtasks(previous);
      toast.error(result.error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[min(94vw,620px)]">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            Link it to a project, estimate the effort, and give it a due date and time.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs doing?"
              autoFocus
              maxLength={200}
            />
          </div>

          <div>
            <Label htmlFor="task-notes">Notes</Label>
            <Textarea
              id="task-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Context, links, the next concrete step…"
              rows={3}
              maxLength={5000}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="task-project">Project</Label>
              <Select
                value={projectId ?? "inbox"}
                onValueChange={(value) => setProjectId(value === "inbox" ? null : value)}
              >
                <SelectTrigger id="task-project">
                  <SelectValue placeholder="Inbox" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inbox">Inbox</SelectItem>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      {project.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-2">
                <div>
                  <Label htmlFor="task-due">Due date</Label>
                  <Input
                    id="task-due"
                    type="date"
                    value={dueDate ?? ""}
                    onChange={(event) => setDueDate(event.target.value || null)}
                  />
                </div>
                <div>
                  <Label htmlFor="task-due-time">Time</Label>
                  <Input
                    id="task-due-time"
                    type="time"
                    value={dueTime ?? ""}
                    onChange={(event) => setDueTime(event.target.value || null)}
                    disabled={!dueDate}
                  />
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={dueDate === today ? "secondary" : "quiet"}
                  onClick={() => setDueDate(today)}
                >
                  Today
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={dueDate === addDaysToKey(today, 1) ? "secondary" : "quiet"}
                  onClick={() => setDueDate(addDaysToKey(today, 1))}
                >
                  Tomorrow
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={dueDate === null ? "secondary" : "quiet"}
                  onClick={() => {
                    setDueDate(null);
                    setDueTime(null);
                  }}
                >
                  No date
                </Button>
                {dueTime ? (
                  <Button type="button" size="sm" variant="quiet" onClick={() => setDueTime(null)}>
                    Clear time
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <Label htmlFor="task-estimate">Estimate</Label>
                <FieldHint>{estimateTimeLabel(estimate, focusMinutes)}</FieldHint>
              </div>
              <Input
                id="task-estimate"
                type="number"
                min={0}
                max={20}
                value={estimate}
                onChange={(event) =>
                  setEstimate(Math.max(0, Math.min(20, Number(event.target.value) || 0)))
                }
                className="w-20 text-center"
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {ESTIMATE_PRESETS.map((preset) => (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant={estimate === preset ? "secondary" : "quiet"}
                  onClick={() => setEstimate(preset)}
                >
                  {preset === 0 ? "None" : `${preset}`}
                </Button>
              ))}
            </div>
          </div>

          {task ? (
            <div className="border-hairline border-t pt-4">
              <div className="flex items-center justify-between">
                <Label className="mb-0">Subtasks</Label>
                <span className="text-muted text-[11px]">
                  {subtasks.filter((subtask) => subtask.completed).length}/{subtasks.length} done
                </span>
              </div>
              <div className="mt-2 space-y-1">
                {subtasks.map((subtask) => (
                  <div
                    key={subtask.id}
                    className="group hover:bg-surface-2 flex items-center gap-2 rounded-xs px-1 py-1.5"
                  >
                    <Checkbox
                      checked={subtask.completed}
                      onCheckedChange={(checked) => void toggleSubtask(subtask, Boolean(checked))}
                      aria-label={`Mark ${subtask.title} complete`}
                    />
                    <span
                      className={
                        subtask.completed
                          ? "text-muted min-w-0 flex-1 truncate text-sm line-through"
                          : "text-ink-soft min-w-0 flex-1 truncate text-sm"
                      }
                    >
                      {subtask.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => void removeSubtask(subtask)}
                      className="text-muted hover:text-signal-ink rounded-xs p-1 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                      aria-label={`Delete ${subtask.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
                {subtasks.length === 0 ? (
                  <p className="text-muted px-1 py-2 text-xs">
                    Break the task into steps you can finish in one sitting.
                  </p>
                ) : null}
              </div>
              <div className="mt-2 flex gap-2">
                <Input
                  value={newSubtask}
                  onChange={(event) => setNewSubtask(event.target.value)}
                  placeholder="Add a subtask"
                  maxLength={200}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      void addSubtask();
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="secondary"
                  size="icon"
                  onClick={() => void addSubtask()}
                  disabled={subtaskPending || !newSubtask.trim()}
                  aria-label="Add subtask"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <p className="border-hairline text-muted border-t pt-4 text-xs">
              Save the task first to add subtasks.
            </p>
          )}

          {error ? (
            <p role="alert" className="text-signal-ink text-sm">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={pending}>
              {pending ? "Saving…" : task ? "Save changes" : "Add task"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
