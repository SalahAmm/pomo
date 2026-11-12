"use client";

import { createContext, useContext, useEffect } from "react";
import { LazyMotion, MotionConfig, domAnimation } from "motion/react";

const AppReducedMotionContext = createContext(false);

export function useAppReducedMotion(): boolean {
  return useContext(AppReducedMotionContext);
}

export function MotionProvider({
  reducedMotion,
  children,
}: {
  reducedMotion: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    document.documentElement.classList.toggle("reduce-motion", reducedMotion);
  }, [reducedMotion]);

  return (
    <AppReducedMotionContext.Provider value={reducedMotion}>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>{children}</MotionConfig>
      </LazyMotion>
    </AppReducedMotionContext.Provider>
  );
}
