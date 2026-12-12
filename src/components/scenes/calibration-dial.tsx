"use client";

import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { formatPercent } from "@/lib/format";

/** Estimate accuracy as a calibration instrument: needle over a paper arc. */
export function CalibrationDial({ accuracy }: { accuracy: number }) {
  const reducedMotion = useAppReducedMotion();
  const clamped = Math.min(1, Math.max(0, accuracy));
  // SVG angles (y-down): 180° = left/start of arc, 270° = top, 360° = right/end.
  const needleAngle = 180 + clamped * 180;

  return (
    <figure
      role="img"
      aria-label={`Estimate calibration: ${formatPercent(clamped)} of estimated tasks landed within 20% of their estimate.`}
      className="w-[200px] shrink-0"
    >
      <svg viewBox="0 0 200 112" className="w-full" aria-hidden="true">
        <path
          d="M20 96 A80 80 0 0 1 180 96"
          fill="none"
          stroke="var(--hairline)"
          strokeWidth="10"
          strokeLinecap="round"
        />
        <m.path
          d="M20 96 A80 80 0 0 1 180 96"
          fill="none"
          stroke="var(--signal)"
          strokeWidth="10"
          strokeLinecap="round"
          initial={reducedMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: clamped }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
        {[180, 225, 270, 315, 360].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          const x1 = 100 + 68 * Math.cos(rad);
          const y1 = 96 + 68 * Math.sin(rad);
          const x2 = 100 + 74 * Math.cos(rad);
          const y2 = 96 + 74 * Math.sin(rad);
          return (
            <line
              key={deg}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="var(--muted-2)"
              strokeWidth="1.6"
            />
          );
        })}
        <m.g
          initial={{ rotate: reducedMotion ? needleAngle : 180 }}
          animate={{ rotate: needleAngle }}
          transition={{ type: "spring", stiffness: 60, damping: 12 }}
          style={{ transformOrigin: "100px 96px" }}
        >
          <line
            x1="100"
            y1="96"
            x2="158"
            y2="96"
            stroke="var(--ink)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </m.g>
        <circle cx="100" cy="96" r="6" fill="var(--ink)" />
      </svg>
    </figure>
  );
}
