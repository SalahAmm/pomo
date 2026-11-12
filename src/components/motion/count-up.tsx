"use client";

import { useEffect, useState } from "react";
import { animate, useReducedMotion } from "motion/react";
import { useAppReducedMotion } from "./motion-provider";

export function CountUp({
  value,
  className,
  formatValue = String,
}: {
  value: number;
  className?: string;
  formatValue?: (value: number) => string;
}) {
  const appReducedMotion = useAppReducedMotion();
  const systemReducedMotion = useReducedMotion();
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    if (appReducedMotion) return;

    const controls = animate(0, value, {
      duration: systemReducedMotion ? 0.01 : 0.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setAnimated(Math.round(latest)),
    });
    return () => controls.stop();
  }, [appReducedMotion, systemReducedMotion, value]);

  const display = appReducedMotion ? value : animated;

  return (
    <span className={className}>
      <span aria-hidden="true">{formatValue(display)}</span>
      <span className="sr-only">{formatValue(value)}</span>
    </span>
  );
}
