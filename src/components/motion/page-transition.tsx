"use client";

import { m } from "motion/react";
import { useAppReducedMotion } from "./motion-provider";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const reducedMotion = useAppReducedMotion();

  return (
    <m.div
      initial={reducedMotion ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </m.div>
  );
}
