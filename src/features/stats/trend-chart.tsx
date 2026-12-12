"use client";

import { area, curveMonotoneX, line } from "d3-shape";
import { scaleLinear, scalePoint } from "d3-scale";
import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { formatMinutes } from "@/lib/format";
import type { WeekPoint } from "./aggregate";

const WIDTH = 640;
const HEIGHT = 180;
const PADDING = { top: 10, right: 8, bottom: 12, left: 8 };

export function TrendChart({ weeks }: { weeks: WeekPoint[] }) {
  const reducedMotion = useAppReducedMotion();
  const totalSeconds = weeks.reduce((sum, week) => sum + week.focusSeconds, 0);
  const activeWeeks = weeks.filter((week) => week.focusSeconds > 0).length;
  const bestWeek = weeks.reduce<WeekPoint | null>((best, week) => {
    if (week.focusSeconds <= 0) return best;
    if (!best || week.focusSeconds > best.focusSeconds) return week;
    return best;
  }, null);
  const bestIndex = bestWeek ? weeks.indexOf(bestWeek) : -1;
  const maxSeconds = Math.max(1, ...weeks.map((week) => week.focusSeconds));
  const x = scalePoint<number>()
    .domain(weeks.map((_, index) => index))
    .range([PADDING.left, WIDTH - PADDING.right]);
  const y = scaleLinear()
    .domain([0, maxSeconds])
    .range([HEIGHT - PADDING.bottom, PADDING.top]);
  const indices = weeks.map((_, index) => index);
  const linePath =
    line<number>()
      .x((index) => x(index) ?? 0)
      .y((index) => y(weeks[index]?.focusSeconds ?? 0))
      .curve(curveMonotoneX)(indices) ?? "";
  const areaPath =
    area<number>()
      .x((index) => x(index) ?? 0)
      .y0(HEIGHT - PADDING.bottom)
      .y1((index) => y(weeks[index]?.focusSeconds ?? 0))
      .curve(curveMonotoneX)(indices) ?? "";
  const labels = [weeks[0], weeks[Math.floor(weeks.length / 2)], weeks[weeks.length - 1]].filter(
    (week): week is WeekPoint => Boolean(week),
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-muted text-[10px]">
          {formatMinutes(totalSeconds / 60)} across {activeWeeks}{" "}
          {activeWeeks === 1 ? "active week" : "active weeks"}
        </p>
        {bestWeek ? (
          <p className="text-muted text-[10px]">
            Best · {bestWeek.label} · {formatMinutes(bestWeek.focusSeconds / 60)}
          </p>
        ) : null}
      </div>

      <div className="relative mt-4">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full overflow-visible"
          aria-hidden="true"
        >
          {[0, 0.5, 1].map((fraction) => (
            <line
              key={fraction}
              x1={PADDING.left}
              x2={WIDTH - PADDING.right}
              y1={y(maxSeconds * fraction)}
              y2={y(maxSeconds * fraction)}
              stroke="var(--chart-grid)"
              strokeDasharray={fraction === 0 ? undefined : "3 6"}
            />
          ))}
          <path
            d="M8,150 L90,128 L170,140 L255,108 L340,132 L425,100 L510,124 L632,112 L632,168 L8,168 Z"
            fill="var(--surface-3)"
            opacity="0.55"
            aria-hidden="true"
          />
          <m.path
            d={areaPath}
            fill="var(--signal)"
            initial={reducedMotion ? false : { opacity: 0 }}
            whileInView={{ opacity: 0.08 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.08 }}
          />
          <m.path
            d={linePath}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={reducedMotion ? false : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          />
          {weeks.map((week, index) => (
            <circle
              key={week.key}
              cx={x(index) ?? 0}
              cy={y(week.focusSeconds)}
              r={week.focusSeconds > 0 ? 2.6 : 1.8}
              fill={week.focusSeconds > 0 ? "var(--signal)" : "var(--hairline-strong)"}
            />
          ))}
          {bestWeek && bestIndex >= 0 ? (
            <g aria-hidden="true">
              <path
                d={`M${x(bestIndex) ?? 0} ${y(bestWeek.focusSeconds)} v-12`}
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <path
                d={`M${x(bestIndex) ?? 0} ${y(bestWeek.focusSeconds) - 12} l14 4.5 -14 4.5 Z`}
                fill="var(--signal)"
              />
            </g>
          ) : null}
        </svg>

        {totalSeconds === 0 ? (
          <p className="text-muted-2 absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[11px]">
            Start a focus session to draw the line.
          </p>
        ) : null}
      </div>

      <div className="text-muted-2 mt-1 flex justify-between text-[9px]">
        {labels.map((week) => (
          <span key={week.key}>{week.label}</span>
        ))}
      </div>

      <table className="sr-only">
        <caption>Weekly focus time for the last {weeks.length} weeks</caption>
        <thead>
          <tr>
            <th scope="col">Week of</th>
            <th scope="col">Focus time</th>
            <th scope="col">Pomodoros</th>
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.key}>
              <th scope="row">{week.label}</th>
              <td>{formatMinutes(week.focusSeconds / 60)}</td>
              <td>{week.completedPomodoros}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
