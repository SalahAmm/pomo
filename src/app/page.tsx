import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatInTimeZone } from "date-fns-tz";
import { Button } from "@/components/ui/button";
import { StreakStage } from "@/features/streak/streak-stage";
import { getTodayData } from "@/features/today/service";
import { TodaySessions } from "@/features/today/today-sessions";
import { TodayStats } from "@/features/today/today-stats";
import { RaceCard } from "@/features/leaderboard/race-card";
import { getTodayRace } from "@/features/leaderboard/service";
import { TodayTimerCard } from "@/features/today/today-timer-card";
import { NewTaskButton } from "@/features/tasks/new-task-button";
import { QuickAdd } from "@/features/tasks/quick-add";
import { TaskRow } from "@/features/tasks/task-row";
import { formatLongDate } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";

export const metadata: Metadata = {
  title: "Today",
};

export default async function TodayPage() {
  const [data, race] = await Promise.all([getTodayData(), getTodayRace()]);
  const { settings, today, now, tasks, summary, streak, completedToday } = data;

  const hour = Number(formatInTimeZone(now, settings.timeZone, "H"));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const focusLabel = formatMinutes(summary.todayFocusSeconds / 60);

  const summaryLine =
    tasks.length > 0
      ? `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} in view · ${completedToday} done · ${focusLabel} focused`
      : "Nothing scheduled. Add a task or start a free focus block.";

  return (
    <div className="pb-4">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="micro-label text-signal-strong">{formatLongDate(now, settings.timeZone)}</p>
          <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
            {greeting}.
          </h1>
          <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">{summaryLine}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button asChild variant="secondary">
            <Link href="/tasks">
              All tasks
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
          <NewTaskButton />
        </div>
      </header>

      <StreakStage streak={streak} className="mt-8" />

      <RaceCard race={race} />

      <section className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <TodayTimerCard streak={streak} today={today} timeZone={settings.timeZone} />
        <TodayStats
          summary={summary}
          completedToday={completedToday}
          goalMinutes={settings.dailyGoalMinutes}
        />
      </section>

      <section className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="micro-label text-muted">Tasks</p>
              <h2 className="text-ink mt-1.5 font-serif text-[30px] leading-none tracking-[-0.03em]">
                Today’s list
              </h2>
            </div>
            <Link
              href="/tasks?view=today"
              className="text-muted hover:text-ink text-[11px] transition-colors"
            >
              View all
            </Link>
          </div>

          <QuickAdd className="mt-4" />

          {tasks.length > 0 ? (
            <div className="mt-3">
              {tasks.map((task) => (
                <TaskRow key={task.id} task={task} today={today} showProject showDue />
              ))}
            </div>
          ) : (
            <div className="border-hairline mt-4 rounded-md border border-dashed px-5 py-10 text-center">
              <p className="text-ink text-[14px] font-medium">Nothing due today.</p>
              <p className="text-muted mx-auto mt-1.5 max-w-sm text-[12px] leading-relaxed">
                Add something small, or pull a task forward from{" "}
                <Link href="/tasks" className="text-ink-soft underline underline-offset-2">
                  Tasks
                </Link>
                .
              </p>
              <NewTaskButton className="mt-4" size="sm" />
            </div>
          )}
        </div>

        <TodaySessions sessions={data.sessions} timeZone={settings.timeZone} />
      </section>
    </div>
  );
}
