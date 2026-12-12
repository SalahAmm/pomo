"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  BarChart3,
  Check,
  CheckSquare,
  Coffee,
  Folder,
  Inbox,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  SkipForward,
  Sun,
  Timer,
  Trophy,
} from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import { useTaskEditor } from "@/features/tasks/task-editor-provider";
import { useTimerStore } from "@/features/timer/store";
import { useTimerActions } from "@/features/timer/use-timer-actions";
import { cn } from "@/lib/utils";
import type { ShellData } from "./data";

const itemClass =
  "flex cursor-default select-none items-center gap-2.5 rounded-xs px-2.5 py-2 text-[13px] text-ink-soft outline-none data-[selected=true]:bg-surface-2 data-[selected=true]:text-ink";

export function CommandPalette({ data }: { data: ShellData }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { openCreate } = useTaskEditor();
  const machine = useTimerStore((state) => state.machine);
  const actions = useTimerActions();

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((current) => !current);
      }
    }
    function onOpen() {
      setOpen(true);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pomo:open-command", onOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pomo:open-command", onOpen);
    };
  }, []);

  function choose(action: () => unknown) {
    setOpen(false);
    void action();
  }

  function go(href: string) {
    choose(() => router.push(href));
  }

  const canStart = machine.status === "idle" || machine.status === "finished";
  const hasTimerActions =
    canStart ||
    machine.status === "running" ||
    machine.status === "paused" ||
    machine.status === "finished";

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showClose={false} className="w-[min(94vw,620px)] overflow-hidden p-0">
        <DialogTitle className="sr-only">Command menu</DialogTitle>
        <DialogDescription className="sr-only">
          Search tasks and projects, jump between pages, or control the timer.
        </DialogDescription>
        <Command
          label="Command menu"
          className="[&_[cmdk-group-heading]]:text-muted [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:tracking-[0.14em] [&_[cmdk-group-heading]]:uppercase"
        >
          <div className="border-hairline flex items-center gap-2.5 border-b px-4">
            <Search className="text-muted h-4 w-4 shrink-0" />
            <Command.Input
              autoFocus
              placeholder="Search tasks, projects, actions…"
              className="text-ink placeholder:text-muted-2 h-13 w-full bg-transparent py-4 text-sm outline-none"
            />
            <Kbd>Esc</Kbd>
          </div>
          <Command.List className="max-h-[62vh] overflow-y-auto p-2">
            <Command.Empty className="text-muted py-10 text-center text-sm">
              No results.
            </Command.Empty>

            <Command.Group heading="Go to">
              <Command.Item
                className={itemClass}
                value="today home dashboard"
                onSelect={() => go("/")}
              >
                <Sun className="text-muted h-4 w-4" /> Today
              </Command.Item>
              <Command.Item className={itemClass} value="tasks list" onSelect={() => go("/tasks")}>
                <CheckSquare className="text-muted h-4 w-4" /> Tasks
              </Command.Item>
              <Command.Item className={itemClass} value="focus timer" onSelect={() => go("/focus")}>
                <Timer className="text-muted h-4 w-4" /> Focus
              </Command.Item>
              {data.settings.leaderboardEnabled ? (
                <Command.Item
                  className={itemClass}
                  value="leaderboard race bots rivals"
                  onSelect={() => go("/leaderboard")}
                >
                  <Trophy className="text-muted h-4 w-4" /> Leaderboard
                </Command.Item>
              ) : null}
              <Command.Item
                className={itemClass}
                value="stats reports"
                onSelect={() => go("/stats")}
              >
                <BarChart3 className="text-muted h-4 w-4" /> Stats
              </Command.Item>
              <Command.Item
                className={itemClass}
                value="settings preferences"
                onSelect={() => go("/settings")}
              >
                <Settings className="text-muted h-4 w-4" /> Settings
              </Command.Item>
            </Command.Group>

            {hasTimerActions ? (
              <Command.Group heading="Timer">
                {canStart ? (
                  <Command.Item
                    className={itemClass}
                    value="start focus timer"
                    onSelect={() => choose(() => actions.start("focus", machine.taskId))}
                  >
                    <Play className="text-muted h-4 w-4" /> Start focus
                  </Command.Item>
                ) : null}
                {canStart ? (
                  <Command.Item
                    className={itemClass}
                    value="start short break"
                    onSelect={() => choose(() => actions.start("shortBreak", machine.taskId))}
                  >
                    <Coffee className="text-muted h-4 w-4" /> Start short break
                  </Command.Item>
                ) : null}
                {canStart ? (
                  <Command.Item
                    className={itemClass}
                    value="start long break"
                    onSelect={() => choose(() => actions.start("longBreak", machine.taskId))}
                  >
                    <Coffee className="text-muted h-4 w-4" /> Start long break
                  </Command.Item>
                ) : null}
                {machine.status === "running" ? (
                  <Command.Item
                    className={itemClass}
                    value="pause timer"
                    onSelect={() => choose(() => actions.pause())}
                  >
                    <Pause className="text-muted h-4 w-4" /> Pause timer
                  </Command.Item>
                ) : null}
                {machine.status === "paused" ? (
                  <Command.Item
                    className={itemClass}
                    value="resume timer"
                    onSelect={() => choose(() => actions.resume())}
                  >
                    <Play className="text-muted h-4 w-4" /> Resume timer
                  </Command.Item>
                ) : null}
                {machine.status === "finished" ? (
                  <Command.Item
                    className={itemClass}
                    value="complete session"
                    onSelect={() => choose(() => actions.finalize("complete"))}
                  >
                    <Check className="text-muted h-4 w-4" /> Complete session
                  </Command.Item>
                ) : null}
                {machine.status !== "idle" ? (
                  <>
                    <Command.Item
                      className={itemClass}
                      value="skip session"
                      onSelect={() => choose(() => actions.finalize("skip"))}
                    >
                      <SkipForward className="text-muted h-4 w-4" /> Skip session
                    </Command.Item>
                    <Command.Item
                      className={itemClass}
                      value="reset timer"
                      onSelect={() => choose(() => actions.reset())}
                    >
                      <RotateCcw className="text-muted h-4 w-4" /> Reset timer
                    </Command.Item>
                  </>
                ) : null}
              </Command.Group>
            ) : null}

            <Command.Group heading="Actions">
              <Command.Item
                className={itemClass}
                value="new task create"
                onSelect={() => choose(() => openCreate())}
              >
                <Plus className="text-muted h-4 w-4" /> New task
              </Command.Item>
            </Command.Group>

            {data.focusTasks.length > 0 ? (
              <Command.Group heading="Tasks">
                {data.focusTasks.slice(0, 10).map((task) => (
                  <Command.Item
                    key={task.id}
                    className={itemClass}
                    value={`${task.title} ${task.projectName ?? ""}`}
                    onSelect={() =>
                      choose(() => {
                        if (machine.status === "idle") {
                          void actions.setTask(task.id).then(() => router.push("/focus"));
                        } else {
                          router.push("/focus");
                        }
                      })
                    }
                  >
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: task.projectColor ?? "var(--muted-2)",
                      }}
                    />
                    <span className="min-w-0 flex-1 truncate">{task.title}</span>
                    <span className="text-muted shrink-0 text-[11px]">
                      {task.projectName ?? "Inbox"}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ) : null}

            <Command.Group heading="Projects">
              <Command.Item
                className={itemClass}
                value="inbox project"
                onSelect={() => go("/tasks?project=inbox")}
              >
                <Inbox className="text-muted h-4 w-4" /> Inbox
              </Command.Item>
              {data.projects.map((project) => (
                <Command.Item
                  key={project.id}
                  className={itemClass}
                  value={`${project.name} project`}
                  onSelect={() => go(`/tasks?project=${project.id}`)}
                >
                  <Folder className={cn("h-4 w-4")} style={{ color: project.color }} />
                  {project.name}
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
          <div className="border-hairline text-muted flex items-center gap-3 border-t px-4 py-2.5 text-[10px]">
            <span className="inline-flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd> navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd>↵</Kbd> select
            </span>
            <span className="ml-auto inline-flex items-center gap-1">
              <Kbd>Esc</Kbd> close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
