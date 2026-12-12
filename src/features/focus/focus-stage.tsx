"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  ListChecks,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react";
import { toast } from "sonner";
import { EmberCharacter } from "@/components/scenes/ember-character";
import { TerrainLayers } from "@/components/scenes/terrain";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { updateSettingsAction } from "@/features/settings/actions";
import { broadcastCurrentTimer } from "@/features/settings/broadcast";
import { StreakMoment } from "@/features/streak/streak-moment";
import type { StreakSummary } from "@/features/streak/streak";
import { PipRail } from "@/features/tasks/pip-rail";
import { StartFocusButton } from "@/features/tasks/start-focus-button";
import { SubtaskChecklist } from "@/features/tasks/subtask-checklist";
import { useTaskEditor } from "@/features/tasks/task-editor-provider";
import { overrunSeconds, progress, remainingSeconds } from "@/features/timer/state-machine";
import { useTimerStore } from "@/features/timer/store";
import { TimerRing } from "@/features/timer/timer-ring";
import { useTimerActions } from "@/features/timer/use-timer-actions";
import { formatTime } from "@/lib/dates";
import {
  AMBIENT_IDS,
  AMBIENT_LABELS,
  MODE_LABELS,
  type AmbientPreset,
  type TaskWithMeta,
  type TimerMode,
} from "@/lib/domain";
import { formatClock, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FocusTaskPicker } from "./focus-task-picker";
import type { RecentFocusSession } from "./types";

const MODES: TimerMode[] = ["focus", "shortBreak", "longBreak"];

const AMBIENT_OPTIONS: AmbientPreset[] = ["none", ...AMBIENT_IDS];

export function FocusStage({
  tasks,
  recent,
  streak,
  today,
  timeZone,
}: {
  tasks: TaskWithMeta[];
  recent: RecentFocusSession[];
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

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pendingTask, setPendingTask] = useState<TaskWithMeta | null>(null);
  const [confirmSwitch, setConfirmSwitch] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [actionConfirm, setActionConfirm] = useState<"reset" | "skip" | null>(null);
  const [actionPending, setActionPending] = useState(false);
  const [ambientSaving, setAmbientSaving] = useState(false);

  useEffect(() => {
    function onPickTask() {
      setPickerOpen(true);
    }
    window.addEventListener("pomo:pick-task", onPickTask);
    return () => window.removeEventListener("pomo:pick-task", onPickTask);
  }, []);

  const remaining = remainingSeconds(machine, now);
  const overrun = overrunSeconds(machine, now);
  const currentProgress = progress(machine, now);
  const task = payload.task;
  const estimate = task?.estimatedPomodoros ?? 0;
  const completed = payload.completedPomodoros;
  const isFocus = machine.mode === "focus";
  const hasSubtasks = isFocus && Boolean(task && task.subtasks.length > 0);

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

  async function chooseAmbient(preset: AmbientPreset) {
    if (ambientSaving || preset === payload.settings.ambientPreset) {
      return;
    }
    setAmbientSaving(true);
    const result = await updateSettingsAction({
      ...useTimerStore.getState().payload.settings,
      ambientPreset: preset,
    });
    if (!result.ok) {
      toast.error(result.error);
      setAmbientSaving(false);
      return;
    }
    const fresh = await broadcastCurrentTimer();
    if (fresh) {
      useTimerStore.getState().apply(fresh);
    }
    setAmbientSaving(false);
  }

  async function chooseTask(next: TaskWithMeta | null) {
    if (machine.status === "idle") {
      const ok = await actions.setTask(next?.id ?? null);
      if (ok) {
        setPickerOpen(false);
      }
      return;
    }
    setPendingTask(next);
    setConfirmSwitch(true);
  }

  async function switchTask() {
    if (!pendingTask) {
      setConfirmSwitch(false);
      return;
    }
    setSwitching(true);
    const ended = await actions.finalize(machine.status === "finished" ? "complete" : "abandon");
    if (ended) {
      const started = await actions.start("focus", pendingTask.id);
      if (started) {
        router.refresh();
      }
    }
    setSwitching(false);
    setConfirmSwitch(false);
    setPickerOpen(false);
  }

  async function confirmSessionAction() {
    if (!actionConfirm) {
      return;
    }
    setActionPending(true);
    const ok = actionConfirm === "reset" ? await actions.reset() : await actions.finalize("skip");
    setActionPending(false);
    if (ok) {
      setActionConfirm(null);
      router.refresh();
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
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
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="border-hairline bg-surface relative flex min-h-[620px] flex-col items-center justify-center overflow-hidden rounded-lg border px-5 py-10 sm:py-12">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-28 opacity-50"
            aria-hidden="true"
          >
            <TerrainLayers className="h-full w-full" />
          </div>
          <div className="absolute top-5 left-5 flex items-center gap-2">
            <p className="micro-label text-muted">Focus session</p>
          </div>
          <div className="text-muted absolute top-5 right-5 inline-flex items-center gap-1.5 text-[10px]">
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
          </div>

          <StreakMoment
            streak={streak}
            today={today}
            timeZone={timeZone}
            className="mb-5 w-full max-w-[420px]"
          />

          <div className="border-hairline bg-ground/60 flex items-center gap-1 rounded-sm border p-1">
            {MODES.map((mode) => {
              const active = machine.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => void actions.setMode(mode)}
                  disabled={machine.status !== "idle" || pending}
                  className={cn(
                    "h-7 rounded-xs px-3 text-[11px] font-medium transition-colors disabled:cursor-not-allowed",
                    active
                      ? "bg-ink text-ground"
                      : "text-muted hover:text-ink disabled:hover:text-muted",
                  )}
                >
                  {MODE_LABELS[mode]}
                </button>
              );
            })}
          </div>

          <div className="relative z-10 mt-7 flex items-end justify-center gap-1 sm:mt-8 sm:gap-5">
            <EmberCharacter
              mood={
                machine.status === "finished"
                  ? "celebrate"
                  : machine.status === "paused"
                    ? "paused"
                    : machine.status === "running"
                      ? isFocus
                        ? "focus"
                        : "idle"
                      : "sleep"
              }
              className="mb-2 hidden h-44 w-44 shrink-0 sm:block"
              label={
                machine.status === "running" && isFocus
                  ? "Your Ember is focusing with you"
                  : machine.status === "finished"
                    ? "Your Ember is celebrating a finished session"
                    : undefined
              }
            />
            <TimerRing
              progress={machine.status === "finished" ? 1 : currentProgress}
              overrun={overrun}
              className={cn(
                hasSubtasks
                  ? "h-[220px] w-[220px] shrink-0 sm:h-[350px] sm:w-[350px]"
                  : "h-[240px] w-[240px] shrink-0 min-[420px]:h-[290px] min-[420px]:w-[290px] sm:h-[350px] sm:w-[350px]",
              )}
              arcClassName={machine.status === "finished" ? "animate-pulse-soft" : undefined}
            >
              <div className="text-center">
                <p className="micro-label text-muted">{MODE_LABELS[machine.mode]}</p>
                <div className="timer-digits text-ink mt-2 text-[clamp(3.2rem,8vw,5.2rem)] leading-none">
                  {machine.status === "finished"
                    ? `+${formatClock(overrun)}`
                    : formatClock(remaining)}
                </div>
                <p className="text-muted mt-2 text-[11px]">
                  {machine.status === "finished"
                    ? "Complete the session when you’re ready"
                    : machine.status === "idle"
                      ? `${formatMinutes(machine.durationSeconds / 60)} block`
                      : statusLabel}
                </p>
              </div>
            </TimerRing>
          </div>

          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="border-hairline bg-ground/70 hover:border-hairline-strong hover:bg-surface-2 mt-6 inline-flex max-w-[min(100%,420px)] items-center gap-2.5 rounded-full border px-4 py-2 text-[12px] transition-colors sm:mt-8"
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: payload.project?.color ?? "#6E6E68",
              }}
            />
            <span
              key={task?.id ?? "unlinked-task"}
              className="text-ink animate-fade-in truncate font-medium"
            >
              {task ? task.title : "Link a task"}
            </span>
            <span className="text-muted shrink-0 text-[10px]">{task ? "Change" : "Choose"}</span>
          </button>

          {isFocus && task ? (
            task.subtasks.length > 0 ? (
              <SubtaskChecklist
                key={task.id}
                subtasks={task.subtasks}
                onEdit={() => openEdit(task)}
                className="mt-4 max-w-[420px] sm:mt-5"
              />
            ) : (
              <div className="border-hairline bg-ground/50 mt-4 flex w-full max-w-[420px] items-center justify-between gap-3 rounded-md border px-3 py-2 sm:mt-5">
                <span className="text-muted inline-flex items-center gap-1.5 text-[11px]">
                  <ListChecks className="h-3.5 w-3.5" />
                  No subtasks yet
                </span>
                <button
                  type="button"
                  onClick={() => openEdit(task)}
                  className="text-signal-ink text-[11px] font-medium hover:underline"
                >
                  Add steps
                </button>
              </div>
            )
          ) : null}

          {isFocus && estimate > 0 ? (
            <div className="mt-5">
              <PipRail
                estimate={estimate}
                completed={completed}
                currentProgress={machine.status === "finished" ? 1 : currentProgress}
                size="md"
                showLabel
              />
            </div>
          ) : null}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Button
              size="lg"
              variant="primary"
              onClick={() => void primary()}
              disabled={pending}
              className="min-w-40"
            >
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
                    ? "Complete"
                    : isFocus
                      ? "Start focus"
                      : "Start break"}
            </Button>

            {machine.status !== "idle" ? (
              <>
                <Button
                  variant="ghost"
                  onClick={() => setActionConfirm("reset")}
                  disabled={pending || actionPending}
                >
                  <RotateCcw className="h-4 w-4" />
                  Reset
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => setActionConfirm("skip")}
                  disabled={pending || actionPending}
                >
                  <SkipForward className="h-4 w-4" />
                  Skip
                </Button>
              </>
            ) : null}

            <Button
              variant="ghost"
              size="icon"
              onClick={toggleFullscreen}
              aria-label="Toggle fullscreen"
            >
              <Maximize2 className="h-4 w-4" />
            </Button>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <span className="micro-label text-muted">Ambience</span>
            <div
              className="border-hairline bg-ground/60 flex flex-wrap items-center justify-center gap-1 rounded-sm border p-1"
              role="radiogroup"
              aria-label="Ambience"
            >
              {AMBIENT_OPTIONS.map((preset) => {
                const activePreset = payload.settings.ambientPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    role="radio"
                    aria-checked={activePreset}
                    disabled={ambientSaving}
                    onClick={() => void chooseAmbient(preset)}
                    className={cn(
                      "h-7 rounded-xs px-2.5 text-[11px] font-medium transition-colors disabled:cursor-not-allowed",
                      activePreset
                        ? "bg-ink text-ground"
                        : "text-muted hover:text-ink disabled:hover:text-muted",
                    )}
                  >
                    {AMBIENT_LABELS[preset]}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="text-muted-2 mt-7 text-center text-[10px] leading-relaxed">
            Space start / pause · C complete · S skip · R reset · T task · F fullscreen
          </p>
        </section>

        <aside className="space-y-5">
          <section className="border-hairline bg-surface rounded-lg border">
            <div className="border-hairline flex items-center justify-between gap-3 border-b px-4 py-3.5">
              <div>
                <p className="micro-label text-muted">Up next</p>
                <h2 className="text-ink mt-1 text-[14px] font-medium">Open tasks</h2>
              </div>
              <Link
                href="/tasks"
                className="text-muted hover:text-ink inline-flex items-center gap-1 text-[11px] transition-colors"
              >
                All
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
            {tasks.length === 0 ? (
              <p className="text-muted px-4 py-6 text-[12px] leading-relaxed">
                No open tasks. Add one from Tasks, or start a free focus block.
              </p>
            ) : (
              <ul className="divide-hairline/80 divide-y">
                {tasks.slice(0, 5).map((item) => {
                  const active = machine.taskId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={cn(
                        "flex items-center gap-2.5 px-4 py-3",
                        active && "bg-signal-soft/20",
                      )}
                    >
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: item.project?.color ?? "#6E6E68",
                        }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-ink truncate text-[12px] font-medium">{item.title}</p>
                        <p className="text-muted mt-0.5 truncate text-[10px]">
                          {item.project?.name ?? "Inbox"}
                        </p>
                      </div>
                      {item.estimatedPomodoros > 0 ? (
                        <PipRail
                          estimate={item.estimatedPomodoros}
                          completed={item.completedPomodoros}
                          size="xs"
                          className="shrink-0"
                        />
                      ) : null}
                      <StartFocusButton
                        taskId={item.id}
                        taskTitle={item.title}
                        disabled={active && machine.status !== "idle"}
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="border-hairline bg-surface rounded-lg border">
            <div className="border-hairline border-b px-4 py-3.5">
              <p className="micro-label text-muted">History</p>
              <h2 className="text-ink mt-1 text-[14px] font-medium">Recent sessions</h2>
            </div>
            {recent.length === 0 ? (
              <p className="text-muted px-4 py-6 text-[12px] leading-relaxed">
                Finished sessions will show up here.
              </p>
            ) : (
              <ol className="divide-hairline/80 divide-y">
                {recent.slice(0, 6).map((session) => (
                  <li key={session.id} className="flex items-center gap-2.5 px-4 py-2.5">
                    <span
                      className={cn(
                        "h-1.5 w-1.5 shrink-0 rounded-full",
                        session.status === "completed"
                          ? "bg-positive"
                          : session.status === "abandoned"
                            ? "bg-warning"
                            : "bg-muted-2",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-ink truncate text-[12px]">{session.taskTitle}</p>
                      <p className="text-muted text-[10px]">
                        {formatTime(new Date(session.startedAt), timeZone)}
                        {session.projectName ? ` · ${session.projectName}` : ""}
                      </p>
                    </div>
                    <span className="tabular text-muted shrink-0 text-[10px]">
                      {formatMinutes(session.actualSeconds / 60)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>
      </div>

      <FocusTaskPicker
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        tasks={tasks}
        today={today}
        activeTaskId={task?.id ?? null}
        allowClear={machine.status === "idle"}
        onSelect={(next) => void chooseTask(next)}
      />

      <ConfirmDialog
        open={confirmSwitch}
        onOpenChange={setConfirmSwitch}
        title="Switch tasks mid-session?"
        description={
          pendingTask
            ? `The current session will be logged and focus will start on “${pendingTask.title}”.`
            : "The current session will be logged."
        }
        confirmLabel="End & switch"
        variant="danger"
        pending={switching}
        onConfirm={switchTask}
      />

      <ConfirmDialog
        open={actionConfirm !== null}
        onOpenChange={(open) => {
          if (!open) {
            setActionConfirm(null);
          }
        }}
        title={actionConfirm === "reset" ? "Reset this session?" : "Skip this session?"}
        description={
          actionConfirm === "reset"
            ? "The timer goes back to the start of this mode. Logged focus time stays in your stats."
            : "The session is logged as skipped and the timer moves to the next block."
        }
        confirmLabel={actionConfirm === "reset" ? "Reset" : "Skip"}
        variant="danger"
        pending={actionPending}
        onConfirm={confirmSessionAction}
      />
    </>
  );
}
