"use client";

import { STREAK_MILESTONES } from "@/lib/domain";
import { cn } from "@/lib/utils";

/**
 * The milestone journey as a winding paper trail. Stations sit on a hand-drawn
 * S-curve; reached stations fly their flag, the next station pulses, and a
 * marker shows where the current run stands between stations.
 */
const STATIONS: Array<{ x: number; y: number }> = [
  { x: 36, y: 52 },
  { x: 128, y: 30 },
  { x: 222, y: 48 },
  { x: 312, y: 26 },
  { x: 404, y: 46 },
  { x: 496, y: 28 },
  { x: 588, y: 44 },
];

const TRAIL_PATH =
  "M12,58 C70,66 96,34 128,30 C160,26 190,54 222,48 C254,42 282,24 312,26 C342,28 372,52 404,46 C436,40 466,22 496,28 C526,34 556,50 588,44";

function pointBetween(a: { x: number; y: number }, b: { x: number; y: number }, t: number) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

/** Clamped station lookup: a future milestone can never index past the path. */
function stationAt(index: number) {
  return STATIONS[Math.min(Math.max(index, 0), STATIONS.length - 1)]!;
}

export function JourneyTrail({ current, className }: { current: number; className?: string }) {
  const nextIndex = STREAK_MILESTONES.findIndex((milestone) => milestone > current);
  const reachedIndex = nextIndex === -1 ? STREAK_MILESTONES.length - 1 : nextIndex - 1;

  let marker = STATIONS[0]!;
  if (nextIndex === -1) {
    marker = STATIONS[STATIONS.length - 1]!;
  } else if (nextIndex > 0) {
    const from = STREAK_MILESTONES[reachedIndex]!;
    const to = STREAK_MILESTONES[nextIndex]!;
    const t = Math.min(1, Math.max(0, (current - from) / (to - from)));
    marker = pointBetween(stationAt(reachedIndex), stationAt(nextIndex), t);
  } else {
    const to = STREAK_MILESTONES[0]!;
    marker = pointBetween({ x: 8, y: 58 }, STATIONS[0]!, Math.min(1, current / to));
  }

  return (
    <svg
      viewBox="0 0 624 84"
      className={cn("w-full", className)}
      role="img"
      aria-label={`Milestone trail. Current streak ${current} days. ${
        nextIndex >= 0
          ? `Next milestone ${STREAK_MILESTONES[nextIndex]} days.`
          : "Every milestone reached."
      }`}
    >
      <path
        d={TRAIL_PATH}
        fill="none"
        stroke="var(--hairline-strong)"
        strokeWidth="2.5"
        strokeDasharray="1 7"
        strokeLinecap="round"
      />
      {STATIONS.map((station, index) => {
        const milestone = STREAK_MILESTONES[index]!;
        const reached = current >= milestone;
        const isNext = index === nextIndex;
        return (
          <g key={milestone}>
            {reached ? (
              <g aria-hidden="true">
                <path d={`M${station.x} ${station.y} v-14`} stroke="var(--ink)" strokeWidth="2" />
                <path d={`M${station.x} ${station.y - 14} l13 4 -13 4 Z`} fill="var(--signal)" />
              </g>
            ) : null}
            <circle
              cx={station.x}
              cy={station.y}
              r={isNext ? 6 : 5}
              fill={reached ? "var(--signal)" : "var(--surface)"}
              stroke={isNext ? "var(--signal)" : "var(--hairline-strong)"}
              strokeWidth={isNext ? 2.5 : 2}
              className={isNext ? "animate-pulse-soft" : undefined}
            />
            <text
              x={station.x}
              y={station.y + 22}
              textAnchor="middle"
              fontSize="11"
              fill="var(--muted)"
              aria-hidden="true"
            >
              {milestone}
            </text>
          </g>
        );
      })}
      <circle
        cx={marker.x}
        cy={marker.y}
        r="4"
        fill="var(--ink)"
        stroke="var(--surface)"
        strokeWidth="2"
        aria-hidden="true"
      />
    </svg>
  );
}
