import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { AnimatedBar } from "@/components/motion/animated-bar";
import type { StatsSummary } from "@/features/stats/aggregate";
import { formatMinutes, formatPercent } from "@/lib/format";

export function TodayStats({
  summary,
  completedToday,
  goalMinutes,
}: {
  summary: StatsSummary;
  completedToday: number;
  goalMinutes: number;
}) {
  const focusMinutes = Math.round(summary.todayFocusSeconds / 60);
  const goalSeconds = goalMinutes * 60;
  const remainingSeconds = Math.max(0, goalSeconds - summary.todayFocusSeconds);
  const stats = [
    { label: "Focused", value: formatMinutes(focusMinutes) },
    { label: "Pomodoros", value: String(summary.completedPomodoros) },
    { label: "Tasks done", value: String(completedToday) },
    { label: "Avg session", value: formatMinutes(summary.averageSessionSeconds / 60) },
  ];

  return (
    <section className="border-hairline bg-surface flex flex-col rounded-lg border p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="micro-label text-muted">Today at a glance</p>
        <Link
          href="/stats?period=day"
          className="text-muted hover:text-ink inline-flex items-center gap-1 text-[11px] transition-colors"
        >
          Stats
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6">
        {stats.map((stat) => (
          <div key={stat.label}>
            <p className="text-ink font-serif text-[30px] leading-none tracking-[-0.03em]">
              {stat.value}
            </p>
            <p className="text-muted mt-1.5 text-[11px]">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <div className="flex items-baseline justify-between gap-2">
          <span className="micro-label text-muted">Daily goal</span>
          <span className="tabular text-ink-soft text-[11px]">
            {goalMinutes > 0 ? formatPercent(summary.goalProgress) : "Off"}
          </span>
        </div>
        <AnimatedBar
          value={summary.goalProgress}
          label={
            goalMinutes > 0
              ? `${formatPercent(summary.goalProgress)} of daily goal`
              : "Daily goal off"
          }
          trackClassName="bg-surface-3 mt-2 h-1.5 overflow-hidden rounded-full"
          className="bg-signal rounded-full"
        />
        <p className="text-muted mt-2 text-[11px] leading-relaxed">
          {goalMinutes > 0 ? (
            remainingSeconds > 0 ? (
              <>
                {formatMinutes(goalMinutes)} target · {formatMinutes(remainingSeconds / 60)} to go
              </>
            ) : (
              <>Goal reached. Anything else is a bonus.</>
            )
          ) : (
            <>
              Set a daily focus target in{" "}
              <Link href="/settings" className="text-ink-soft underline underline-offset-2">
                Settings
              </Link>
              .
            </>
          )}
        </p>
      </div>
    </section>
  );
}
