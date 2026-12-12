"use client";

import { useMemo } from "react";
import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { formatMinutes } from "@/lib/format";
export interface DayArcPoint {
  label: string;
  focusSeconds: number;
}

/**
 * One day as a sun path: focus by hour becomes the horizon terrain, and the
 * sun rests at your peak hour. Purely derived from hourly points.
 */
export function DayArc({ points }: { points: DayArcPoint[] }) {
  const reducedMotion = useAppReducedMotion();

  const model = useMemo(() => {
    const values = points.map((point) => point.focusSeconds);
    const max = Math.max(60, ...values);
    const peakIndex = values.indexOf(Math.max(...values));
    const width = 640;
    const baseY = 104;
    const x = (index: number) => (index / Math.max(1, points.length - 1)) * width;
    const y = (value: number) => baseY - (value / max) * 72;
    const line = values
      .map(
        (value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
      )
      .join(" ");
    const peak = points[peakIndex];
    const sunX = x(peakIndex);
    const sunY = Math.max(14, baseY - 86 + Math.abs(peakIndex - points.length / 2) * 1.1);
    return { line, peak, sunX, sunY, baseY, width, hasData: values.some((v) => v > 0) };
  }, [points]);

  if (!model.hasData || !model.peak) {
    return (
      <p className="text-muted py-8 text-center text-[12px]">
        No focus time this day yet — the sun rises with your first block.
      </p>
    );
  }

  return (
    <figure
      role="img"
      aria-label={`Day arc. Peak focus at ${model.peak.label}, ${formatMinutes(model.peak.focusSeconds / 60)}.`}
    >
      <svg viewBox="0 0 640 128" className="w-full" aria-hidden="true">
        <path
          d={model.line}
          fill="none"
          stroke="var(--signal)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          opacity="0.9"
        />
        <path d={`${model.line} L640,128 L0,128 Z`} fill="var(--signal)" opacity="0.08" />
        <line
          x1="0"
          y1={model.baseY}
          x2="640"
          y2={model.baseY}
          stroke="var(--hairline-strong)"
          strokeWidth="1.2"
        />
        <m.circle
          cx={model.sunX}
          cy={model.sunY}
          r="10"
          fill="var(--signal)"
          initial={reducedMotion ? false : { scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 200, damping: 16, delay: 0.25 }}
          style={{ transformOrigin: `${model.sunX}px ${model.sunY}px` }}
        />
        <path
          d={`M${model.sunX} ${model.sunY} L${model.sunX} ${model.baseY}`}
          stroke="var(--signal)"
          strokeWidth="1.2"
          strokeDasharray="2 4"
          opacity="0.6"
        />
      </svg>
      <figcaption className="text-muted mt-1 flex justify-between text-[9px]">
        <span>00:00</span>
        <span className="text-ink-soft font-medium">
          Peak {model.peak.label} · {formatMinutes(model.peak.focusSeconds / 60)}
        </span>
        <span>23:00</span>
      </figcaption>
    </figure>
  );
}
