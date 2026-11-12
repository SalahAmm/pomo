"use client";

import { m } from "motion/react";
import { clamp } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useAppReducedMotion } from "./motion-provider";

export function AnimatedBar({
  value,
  label,
  className,
  trackClassName,
}: {
  value: number;
  label: string;
  className?: string;
  trackClassName?: string;
}) {
  const reducedMotion = useAppReducedMotion();

  return (
    <div className={trackClassName} role="img" aria-label={label}>
      <m.div
        className={cn("h-full origin-left", className)}
        style={{ width: `${clamp(value, 0, 1) * 100}%` }}
        initial={reducedMotion ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
}
