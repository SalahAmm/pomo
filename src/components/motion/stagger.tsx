"use client";

import { m, type HTMLMotionProps } from "motion/react";
import { useAppReducedMotion } from "./motion-provider";

export function Stagger({
  children,
  className,
  delayChildren = 0,
  staggerChildren = 0.05,
  ...props
}: HTMLMotionProps<"div"> & {
  delayChildren?: number;
  staggerChildren?: number;
}) {
  const reducedMotion = useAppReducedMotion();

  return (
    <m.div
      {...props}
      className={className}
      initial={reducedMotion ? false : "hidden"}
      whileInView="show"
      viewport={{ once: true, margin: "-40px" }}
      variants={{
        hidden: {},
        show: { transition: { delayChildren, staggerChildren } },
      }}
    >
      {children}
    </m.div>
  );
}

export function StaggerItem({ children, className, ...props }: HTMLMotionProps<"div">) {
  return (
    <m.div
      {...props}
      className={className}
      variants={{
        hidden: { opacity: 0, y: 8 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.36, ease: [0.22, 1, 0.36, 1] },
        },
      }}
    >
      {children}
    </m.div>
  );
}
