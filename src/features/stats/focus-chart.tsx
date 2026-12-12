"use client";

import { useRef, useState } from "react";
import type { StatsPeriod } from "@/lib/domain";
import { formatHoursShort, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DayArc } from "@/components/scenes/day-arc";
import type { ChartPoint } from "./aggregate";

function defaultIndex(points: ChartPoint[]): number {
  let index = 0;
  points.forEach((point, pointIndex) => {
    if (point.focusSeconds > 0) index = pointIndex;
  });
  return index;
}

export function FocusChart({
  points,
  period,
  goalMinutes,
}: {
  points: ChartPoint[];
  period: StatsPeriod;
  goalMinutes: number;
}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const requested = selectedKey ? points.findIndex((point) => point.key === selectedKey) : -1;
  const selected = requested >= 0 ? requested : defaultIndex(points);

  const maxSeconds = Math.max(
    1,
    goalMinutes > 0 && (period === "week" || period === "month") ? goalMinutes * 60 : 0,
    ...points.map((point) => point.focusSeconds),
  );
  const chartScale = 0.88;
  const goalPercent =
    goalMinutes > 0 && (period === "week" || period === "month")
      ? ((goalMinutes * 60) / maxSeconds) * 100 * chartScale
      : null;
  const totalSeconds = points.reduce((sum, point) => sum + point.focusSeconds, 0);
  const current = points[selected] ?? points[0];
  const labelEvery = points.length <= 12 ? 1 : Math.ceil(points.length / 6);
  const compactValues = points.length > 12;
  const valueVisibility =
    points.length <= 7 ? "" : points.length <= 12 ? "hidden sm:block" : "hidden lg:block";
  const valueTextSize = compactValues ? "text-[8px] xl:text-[9px]" : "text-[9px]";

  function moveTo(index: number) {
    const next = Math.max(0, Math.min(points.length - 1, index));
    const point = points[next];
    if (point) setSelectedKey(point.key);
    buttons.current[next]?.focus();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro-label text-muted-2">
            {period === "day" ? "By hour" : period === "all" ? "Monthly totals" : "Daily focus"}
          </p>
          <p className="text-muted mt-1 text-[10px]">{formatMinutes(totalSeconds / 60)} total</p>
        </div>
        {current ? (
          <p className="text-ink-soft text-[11px]" aria-live="polite">
            <span className="font-medium">{current.label}</span>
            <span className="text-muted"> · {formatMinutes(current.focusSeconds / 60)}</span>
            <span className="text-muted-2">
              {" "}
              · {current.completedPomodoros}{" "}
              {current.completedPomodoros === 1 ? "pomodoro" : "pomodoros"}
            </span>
          </p>
        ) : null}
      </div>

      {period === "day" ? (
        <div className="mt-4">
          <DayArc points={points} />
        </div>
      ) : null}

      <div className={`relative mt-5 ${period === "day" ? "h-32" : "h-48"}`}>
        {goalPercent !== null ? (
          <div
            className="border-hairline-strong pointer-events-none absolute inset-x-0 z-10 border-t border-dashed"
            style={{ bottom: `${goalPercent}%` }}
          >
            <span className="text-muted-2 absolute -top-4 right-0 text-[9px] tracking-[0.12em] uppercase">
              Daily goal
            </span>
          </div>
        ) : null}

        <div
          className="flex h-full items-end gap-[3px]"
          role="group"
          aria-label="Focus time chart. Use arrow keys to inspect a bar."
        >
          {points.map((point, index) => {
            const height =
              point.focusSeconds > 0
                ? Math.max(2, (point.focusSeconds / maxSeconds) * 100 * chartScale)
                : 0;
            return (
              <button
                key={point.key}
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                type="button"
                onClick={() => setSelectedKey(point.key)}
                onFocus={() => setSelectedKey(point.key)}
                onMouseEnter={() => setSelectedKey(point.key)}
                onKeyDown={(event) => {
                  if (event.key === "ArrowRight") {
                    event.preventDefault();
                    moveTo(index + 1);
                  } else if (event.key === "ArrowLeft") {
                    event.preventDefault();
                    moveTo(index - 1);
                  } else if (event.key === "Home") {
                    event.preventDefault();
                    moveTo(0);
                  } else if (event.key === "End") {
                    event.preventDefault();
                    moveTo(points.length - 1);
                  }
                }}
                tabIndex={index === selected ? 0 : -1}
                aria-pressed={index === selected}
                aria-label={`${point.label}: ${formatMinutes(point.focusSeconds / 60)}, ${
                  point.completedPomodoros
                } ${point.completedPomodoros === 1 ? "pomodoro" : "pomodoros"}${
                  point.isFuture ? ", future" : ""
                }`}
                className="group flex h-full flex-1 cursor-pointer items-end rounded-t-[2px] focus-visible:outline-offset-2"
              >
                <span className="relative block w-full" style={{ height: `${height}%` }}>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-0 block transition-[background-color] duration-500 ease-[var(--ease-signal)]",
                      point.isFuture
                        ? "bg-surface-3"
                        : index === selected
                          ? "bg-signal"
                          : "bg-signal/65 group-hover:bg-signal/85",
                      height === 0 && "bg-hairline",
                    )}
                    style={{
                      clipPath: height > 0 ? "polygon(0 100%, 50% 4%, 100% 100%)" : undefined,
                    }}
                  />
                  {point.focusSeconds > 0 ? (
                    <span
                      aria-hidden="true"
                      className={cn(
                        "pointer-events-none absolute bottom-full left-1/2 z-20 -translate-x-1/2 pb-1 leading-none font-medium whitespace-nowrap tabular-nums",
                        valueTextSize,
                        valueVisibility,
                        index === selected ? "text-ink" : "text-muted-2",
                      )}
                    >
                      {compactValues
                        ? formatHoursShort(point.focusSeconds)
                        : formatMinutes(point.focusSeconds / 60)}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
        {totalSeconds === 0 ? (
          <p className="text-muted-2 pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[11px]">
            No focus time in this period yet.
          </p>
        ) : null}
      </div>

      <div className="text-muted-2 mt-2 flex gap-[3px]" aria-hidden="true">
        {points.map((point, index) => (
          <span key={point.key} className="min-w-0 flex-1 text-center text-[8px] whitespace-nowrap">
            {index % labelEvery === 0 ? point.label : ""}
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{period === "all" ? "Monthly focus totals" : "Focus time by period"}</caption>
        <thead>
          <tr>
            <th scope="col">Period</th>
            <th scope="col">Focus time</th>
            <th scope="col">Pomodoros</th>
          </tr>
        </thead>
        <tbody>
          {points.map((point) => (
            <tr key={point.key}>
              <th scope="row">{point.label}</th>
              <td>{formatMinutes(point.focusSeconds / 60)}</td>
              <td>{point.completedPomodoros}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
