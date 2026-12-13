"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import type { StatsPeriod, StatsView } from "@/lib/domain";
import type { StreakSummary } from "@/features/streak/streak";
import { cn } from "@/lib/utils";
import { buildDailyStats } from "./aggregate";
import { buildStatsData, buildStatsInsights, type StatsDataset } from "./compute";
import { FocusCalendar } from "./focus-calendar";
import { StatsOverview } from "./overview";
import { parseStatsParams, resolveStatsPeriod, statsHref } from "./periods";
import { StatsPlanning } from "./planning";
import { StatsViewTabs } from "./stats-controls";
import { StatsTrends } from "./trends";

/**
 * Client home for Stats. The dataset arrives once from the server; period
 * and view are local state mirrored into the URL with history.replaceState,
 * so switching tabs recomputes locally (memoized) instead of refetching.
 * Deep links and back/forward still work: state initializes from the URL
 * and re-syncs on popstate.
 */
export function StatsShell({
  dataset,
  streak,
  initialPeriod,
  initialView,
  initialDateKey,
}: {
  dataset: StatsDataset;
  streak: StreakSummary;
  initialPeriod: StatsPeriod;
  initialView: StatsView;
  initialDateKey: string | null;
}) {
  const [period, setPeriod] = useState(initialPeriod);
  const [view, setView] = useState(initialView);
  const [dateKey, setDateKey] = useState<string | null>(initialDateKey);
  const [isPending, startTransition] = useTransition();

  const range = useMemo(
    () => resolveStatsPeriod(period, dateKey, dataset.today, dataset.settings.weekStartsOn),
    [period, dateKey, dataset.today, dataset.settings.weekStartsOn],
  );

  const allDays = useMemo(
    () => buildDailyStats(dataset.sessions, dataset.settings.timeZone),
    [dataset.sessions, dataset.settings.timeZone],
  );

  const data = useMemo(
    () => buildStatsData(dataset, period, view, dateKey, allDays),
    [dataset, period, view, dateKey, allDays],
  );

  const insights = useMemo(() => buildStatsInsights(data), [data]);

  useEffect(() => {
    function onPopState() {
      const parsed = parseStatsParams(
        Object.fromEntries(new URLSearchParams(window.location.search).entries()),
      );
      startTransition(() => {
        setPeriod(parsed.period);
        setView(parsed.view);
        setDateKey(parsed.requestedDateKey);
      });
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function apply(nextPeriod: StatsPeriod, nextView: StatsView, nextDateKey: string | null) {
    window.history.replaceState(
      null,
      "",
      statsHref({ period: nextPeriod, view: nextView, dateKey: nextDateKey }),
    );
    startTransition(() => {
      setPeriod(nextPeriod);
      setView(nextView);
      setDateKey(nextDateKey);
    });
  }

  const handlers = {
    onViewChange: (nextView: StatsView) =>
      apply(period, nextView, range.isCurrent ? null : range.startKey),
    onPeriodChange: (nextPeriod: StatsPeriod) => apply(nextPeriod, view, null),
    onDateChange: (nextDateKey: string) => apply(period, view, nextDateKey),
    onToday: () => apply(period, view, null),
  };

  return (
    <div>
      <FocusCalendar
        key={period}
        days={allDays}
        today={dataset.today}
        weekStartsOn={dataset.settings.weekStartsOn}
        dailyGoalMinutes={dataset.settings.dailyGoalMinutes}
        timeZone={dataset.settings.timeZone}
        sessions={dataset.sessions}
        tasks={dataset.tasks}
        projects={dataset.projects}
        period={period}
        selectedKey={range.startKey ?? dataset.today}
        onSelectDay={(key) => apply("day", view, key)}
        onSelectWeek={(key) => apply("week", view, key)}
        onSelectMonth={(key) => apply("month", view, key)}
        className="mt-6"
      />

      {insights.length > 0 ? (
        <div className="mt-6">
          <p className="text-ink font-serif text-[clamp(1.35rem,3vw,2rem)] leading-[1.15] tracking-[-0.02em] text-balance">
            {insights[0]}
          </p>
          {insights.length > 1 ? (
            <ul aria-label="Highlights" className="mt-3 flex flex-wrap gap-2">
              {insights.slice(1).map((insight) => (
                <li
                  key={insight}
                  className="border-hairline bg-surface text-ink-soft inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px]"
                >
                  <span className="bg-signal h-2 w-2 shrink-0 rotate-45" aria-hidden="true" />
                  {insight}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <StatsViewTabs view={view} onViewChange={handlers.onViewChange} />

      <div
        role="tabpanel"
        id="stats-panel"
        aria-labelledby={`stats-tab-${view}`}
        aria-busy={isPending}
        className={cn("transition-opacity duration-150", isPending && "opacity-60")}
      >
        {view === "overview" ? <StatsOverview data={data} controls={handlers} /> : null}
        {view === "trends" ? (
          <StatsTrends
            data={data}
            days={allDays}
            today={dataset.today}
            streakStartKey={streak.current > 0 ? streak.currentStartKey : null}
          />
        ) : null}
        {view === "planning" ? <StatsPlanning data={data} controls={handlers} /> : null}
      </div>
    </div>
  );
}
