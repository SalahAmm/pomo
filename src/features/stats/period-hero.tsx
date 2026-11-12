"use client";

import { AnimatedBar } from "@/components/motion/animated-bar";
import { CountUp } from "@/components/motion/count-up";
import { formatMinutes, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatsSummary } from "./aggregate";
import type { StatsPeriodRange } from "./periods";

function deltaLabel(current: number, previous: number | null): string {
  if (previous === null) return "No comparison";
  if (previous <= 0) return current > 0 ? "New this period" : "No change";
  const delta = (current - previous) / previous;
  if (Math.abs(delta) < 0.005) return "No change";
  return `${delta > 0 ? "+" : ""}${formatPercent(delta)} vs previous`;
}

export function PeriodHero({
  summary,
  comparison,
  range,
  goalMinutes,
}: {
  summary: StatsSummary;
  comparison: StatsSummary | null;
  range: StatsPeriodRange;
  goalMinutes: number;
}) {
  const totalMinutes = summary.focusSeconds / 60;
  const delta = deltaLabel(summary.focusSeconds, comparison?.focusSeconds ?? null);
  const isPositive = delta.startsWith("+") || delta === "New this period";
  const isNegative = delta.startsWith("-");
  const kpis = [
    {
      label: "Sessions",
      value: String(summary.totalSessions),
      note: `${summary.completedSessions} completed`,
    },
    {
      label: "Pomodoros",
      value: String(summary.completedPomodoros),
      note: `${summary.abandonedSessions} abandoned`,
    },
    {
      label: "Active days",
      value: String(summary.activeDays),
      note: summary.activeDays === 1 ? "day with focus" : "days with focus",
    },
    {
      label: "Avg session",
      value: formatMinutes(summary.averageSessionSeconds / 60),
      note: `${summary.totalSessions} logged`,
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="micro-label text-muted">
            {range.period === "all" ? "Focus time · all time" : "Focus time"}
          </p>
          <div className="mt-2 flex flex-wrap items-end gap-x-3 gap-y-1">
            <CountUp
              value={Math.round(totalMinutes)}
              formatValue={formatMinutes}
              className="text-ink font-serif text-[clamp(3rem,8vw,5.5rem)] leading-[0.82] tracking-[-0.055em]"
            />
            <span
              className={cn(
                "mb-1 rounded-full px-2 py-1 text-[10px] font-medium",
                isPositive
                  ? "bg-positive-soft text-positive"
                  : isNegative
                    ? "bg-warning-soft text-warning"
                    : "bg-surface-2 text-ink-soft",
              )}
            >
              {delta}
            </span>
          </div>
          <p className="text-muted mt-2 text-[11px]">
            {range.rangeLabel} · {summary.totalSessions}{" "}
            {summary.totalSessions === 1 ? "session" : "sessions"}
          </p>
        </div>

        {range.period !== "all" && goalMinutes > 0 ? (
          <div className="w-full max-w-[220px]">
            <div className="flex items-baseline justify-between gap-2">
              <span className="micro-label text-muted">Goal</span>
              <span className="tabular text-ink-soft text-[11px]">
                {formatPercent(summary.goalProgress)}
              </span>
            </div>
            <AnimatedBar
              value={summary.goalProgress}
              label={`${formatPercent(summary.goalProgress)} of the focus goal`}
              trackClassName="bg-surface-3 mt-2 h-1.5 overflow-hidden rounded-full"
              className="bg-signal rounded-full"
            />
            <p className="text-muted-2 mt-2 text-right text-[9px]">
              {formatMinutes(goalMinutes)} daily target
            </p>
          </div>
        ) : null}
      </div>

      <dl className="border-hairline bg-hairline mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-md border sm:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-surface px-3.5 py-3">
            <dt className="text-muted-2 text-[9px] tracking-[0.12em] uppercase">{kpi.label}</dt>
            <dd className="text-ink tabular mt-1.5 text-[17px] leading-none">{kpi.value}</dd>
            <dd className="text-muted-2 mt-1.5 text-[9px]">{kpi.note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
