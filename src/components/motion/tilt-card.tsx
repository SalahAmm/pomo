"use client";

import { m, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { PointerEvent } from "react";
import { useAppReducedMotion } from "./motion-provider";

export function TiltCard({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const appReducedMotion = useAppReducedMotion();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = appReducedMotion || Boolean(systemReducedMotion);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springX = useSpring(rotateX, { stiffness: 180, damping: 22 });
  const springY = useSpring(rotateY, { stiffness: 180, damping: 22 });

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (reducedMotion || event.pointerType !== "mouse") return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    rotateX.set(y * -3);
    rotateY.set(x * 3);
  }

  function reset() {
    rotateX.set(0);
    rotateY.set(0);
  }

  return (
    <m.div
      className={className}
      style={{ rotateX: springX, rotateY: springY, transformPerspective: 900 }}
      onPointerMove={handlePointerMove}
      onPointerLeave={reset}
    >
      {children}
    </m.div>
  );
}
