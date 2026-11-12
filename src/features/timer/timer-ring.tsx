import type * as React from "react";
import { cn } from "@/lib/utils";

export interface TimerRingProps {
  progress: number;
  overrun: number;
  children?: React.ReactNode;
  className?: string;
  trackClassName?: string;
  arcClassName?: string;
}

export function TimerRing({
  progress,
  overrun,
  children,
  className,
  trackClassName,
  arcClassName,
}: TimerRingProps) {
  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, progress));
  const offset = circumference * (1 - clamped);

  return (
    <div className={cn("relative", className)}>
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full -rotate-90"
        aria-hidden="true"
        focusable="false"
      >
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--hairline)"
          strokeWidth="1.25"
          className={trackClassName}
        />
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="none"
          stroke="var(--signal)"
          strokeWidth={overrun > 0 ? 3 : 2.25}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn(
            "transition-[stroke-dashoffset] duration-500 ease-[var(--ease-signal)]",
            arcClassName,
          )}
        />
        {overrun > 0 ? (
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="var(--signal)"
            strokeWidth="7"
            opacity="0.08"
          />
        ) : null}
      </svg>
      {children ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
      ) : null}
    </div>
  );
}
