"use client";

import { useRef } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { StatsPeriod, StatsView } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { StatsPeriodRange } from "./periods";

const PERIODS: { value: StatsPeriod; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "all", label: "All" },
];

const VIEWS: { value: StatsView; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "trends", label: "Trends" },
  { value: "planning", label: "Planning" },
];

export interface StatsControlHandlers {
  onViewChange: (view: StatsView) => void;
  onPeriodChange: (period: StatsPeriod) => void;
  onDateChange: (dateKey: string) => void;
  onToday: () => void;
}

export function StatsViewTabs({
  view,
  onViewChange,
}: {
  view: StatsView;
  onViewChange: (view: StatsView) => void;
}) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function onKeyDown(event: React.KeyboardEvent) {
    const current = VIEWS.findIndex((item) => item.value === view);
    let next = current;
    if (event.key === "ArrowRight") next = (current + 1) % VIEWS.length;
    else if (event.key === "ArrowLeft") next = (current - 1 + VIEWS.length) % VIEWS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = VIEWS.length - 1;
    else return;
    event.preventDefault();
    const target = VIEWS[next]!;
    onViewChange(target.value);
    tabRefs.current[next]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label="Stats view"
      onKeyDown={onKeyDown}
      className="border-hairline mt-5 flex gap-1 border-b"
    >
      {VIEWS.map((item, index) => (
        <button
          key={item.value}
          ref={(element) => {
            tabRefs.current[index] = element;
          }}
          type="button"
          role="tab"
          id={`stats-tab-${item.value}`}
          aria-selected={view === item.value}
          aria-controls="stats-panel"
          onClick={() => onViewChange(item.value)}
          className={cn(
            "-mb-px cursor-pointer border-b-2 px-3 py-2.5 text-[12px] font-medium transition-colors",
            view === item.value
              ? "border-signal text-ink"
              : "text-muted hover:text-ink border-transparent",
          )}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export function StatsPeriodControls({
  range,
  label = "Focus period",
  onPeriodChange,
  onDateChange,
  onToday,
}: {
  range: StatsPeriodRange;
  label?: string;
  onPeriodChange: (period: StatsPeriod) => void;
  onDateChange: (dateKey: string) => void;
  onToday: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label={label}
        className="border-hairline bg-surface flex rounded-sm border p-0.5"
      >
        {PERIODS.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={range.period === item.value}
            aria-current={range.period === item.value ? "true" : undefined}
            onClick={() => onPeriodChange(item.value)}
            className={cn(
              "cursor-pointer rounded-xs px-2.5 py-1.5 text-[11px] font-medium transition-colors",
              range.period === item.value
                ? "bg-signal-strong text-signal-on"
                : "text-muted hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {range.period !== "all" ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous period"
            disabled={!range.previousDateKey}
            onClick={() => range.previousDateKey && onDateChange(range.previousDateKey)}
            className="border-hairline text-muted hover:text-ink hover:border-hairline-strong inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label="Next period"
            disabled={!range.nextDateKey}
            onClick={() => range.nextDateKey && onDateChange(range.nextDateKey)}
            className="border-hairline text-muted hover:text-ink hover:border-hairline-strong inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border transition-colors disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {!range.isCurrent ? (
            <button
              type="button"
              onClick={onToday}
              className="text-muted hover:text-ink inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-sm px-2 text-[10px] transition-colors"
            >
              <CalendarDays className="h-3 w-3" aria-hidden="true" />
              Today
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
