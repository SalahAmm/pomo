import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import type { StatsPeriod, StatsView } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { statsDateHref, statsPeriodHref, statsViewHref, type StatsPeriodRange } from "./periods";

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

export function StatsViewTabs({ view, range }: { view: StatsView; range: StatsPeriodRange }) {
  return (
    <nav aria-label="Stats view" className="border-hairline mt-5 flex gap-1 border-b">
      {VIEWS.map((item) => (
        <Link
          key={item.value}
          href={statsViewHref(item.value, range)}
          aria-current={view === item.value ? "page" : undefined}
          className={cn(
            "-mb-px border-b-2 px-3 py-2.5 text-[12px] font-medium transition-colors",
            view === item.value
              ? "border-signal text-ink"
              : "text-muted hover:text-ink border-transparent",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

export function StatsPeriodControls({
  range,
  view,
  label = "Focus period",
}: {
  range: StatsPeriodRange;
  view: StatsView;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <nav aria-label={label} className="border-hairline bg-surface flex rounded-sm border p-0.5">
        {PERIODS.map((item) => (
          <Link
            key={item.value}
            href={statsPeriodHref(item.value, view)}
            aria-current={range.period === item.value ? "page" : undefined}
            className={cn(
              "rounded-xs px-2.5 py-1.5 text-[11px] font-medium transition-colors",
              range.period === item.value
                ? "bg-signal-strong text-signal-on"
                : "text-muted hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {range.period !== "all" ? (
        <div className="flex items-center gap-1">
          {range.previousDateKey ? (
            <Link
              href={statsDateHref(range, range.previousDateKey, view)}
              className="border-hairline text-muted hover:text-ink hover:border-hairline-strong inline-flex h-7 w-7 items-center justify-center rounded-sm border transition-colors"
              aria-label="Previous period"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span
              className="border-hairline text-muted-2 inline-flex h-7 w-7 items-center justify-center rounded-sm border opacity-40"
              aria-disabled="true"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
          {range.nextDateKey ? (
            <Link
              href={statsDateHref(range, range.nextDateKey, view)}
              className="border-hairline text-muted hover:text-ink hover:border-hairline-strong inline-flex h-7 w-7 items-center justify-center rounded-sm border transition-colors"
              aria-label="Next period"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <span
              className="border-hairline text-muted-2 inline-flex h-7 w-7 items-center justify-center rounded-sm border opacity-40"
              aria-disabled="true"
            >
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
          {!range.isCurrent ? (
            <Link
              href={statsPeriodHref(range.period, view)}
              className="text-muted hover:text-ink inline-flex h-7 items-center gap-1.5 rounded-sm px-2 text-[10px] transition-colors"
            >
              <CalendarDays className="h-3 w-3" />
              Today
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
