"use client";

import { useMemo } from "react";
import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { formatMinutes } from "@/lib/format";
export interface WeekRidgeDay {
  weekday: number;
  label: string;
  focusSeconds: number;
}

/** Weekday rhythm as a paper ridge line with a summit flag on your best day. */
export function WeekRidge({ rhythm }: { rhythm: { weekdays: WeekRidgeDay[] } }) {
  const reducedMotion = useAppReducedMotion();

  const model = useMemo(() => {
    const days = rhythm.weekdays;
    const max = Math.max(60, ...days.map((day) => day.focusSeconds));
    const width = 560;
    const baseY = 92;
    const x = (index: number) => 24 + (index / Math.max(1, days.length - 1)) * (width - 48);
    const y = (value: number) => baseY - (value / max) * 58;
    const line = days
      .map(
        (day, index) =>
          `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(day.focusSeconds).toFixed(1)}`,
      )
      .join(" ");
    const peakIndex = days.findIndex(
      (day) => day.focusSeconds === Math.max(...days.map((d) => d.focusSeconds)),
    );
    const peak = days[peakIndex];
    return {
      line,
      peak,
      peakX: peak ? x(peakIndex) : 0,
      peakY: peak ? y(peak.focusSeconds) : baseY,
      baseY,
      width,
      x,
    };
  }, [rhythm]);

  if (!model.peak || model.peak.focusSeconds === 0) {
    return <p className="text-muted py-6 text-center text-[12px]">No focus rhythm yet.</p>;
  }

  return (
    <figure
      role="img"
      aria-label={`Weekday ridge. Strongest day ${model.peak.label}, ${formatMinutes(model.peak.focusSeconds / 60)} of focus.`}
    >
      <svg viewBox="0 0 560 118" className="w-full" aria-hidden="true">
        <path d={`${model.line} L560,118 L0,118 Z`} fill="var(--signal-soft)" opacity="0.7" />
        <m.path
          d={model.line}
          fill="none"
          stroke="var(--signal-strong)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
        <g>
          <path d={`M${model.peakX} ${model.peakY} v-13`} stroke="var(--ink)" strokeWidth="2" />
          <path d={`M${model.peakX} ${model.peakY - 13} l12 3.5 -12 3.5 Z`} fill="var(--signal)" />
        </g>
        {rhythm.weekdays.map((day, index) => (
          <text
            key={day.weekday}
            x={model.x(index)}
            y={112}
            textAnchor="middle"
            fontSize="10"
            fill="var(--muted)"
          >
            {day.label}
          </text>
        ))}
      </svg>
    </figure>
  );
}
