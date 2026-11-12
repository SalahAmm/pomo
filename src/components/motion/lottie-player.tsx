"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { LottieHandle } from "lottie-react";
import { useReducedMotion } from "motion/react";
import { useAppReducedMotion } from "./motion-provider";
import { recolorLottie } from "./lottie-palette";
import { cn } from "@/lib/utils";

const Lottie = dynamic(() => import("lottie-react").then((module) => module.Lottie), {
  ssr: false,
  loading: () => null,
}) as typeof import("lottie-react").Lottie;

export function LottiePlayer({
  animationData,
  className,
  fallback,
  loop = true,
  onComplete,
}: {
  animationData: object;
  className?: string;
  fallback?: ReactNode;
  loop?: boolean;
  onComplete?: () => void;
}) {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const lottieRef = useRef<LottieHandle>(null);
  const [inView, setInView] = useState(false);
  const [failed, setFailed] = useState(false);
  const [animation, setAnimation] = useState(animationData);
  const appReducedMotion = useAppReducedMotion();
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = appReducedMotion || systemReducedMotion;

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { rootMargin: "120px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = wrapperRef.current;
    if (!element) return;

    const update = () => {
      const styles = getComputedStyle(element);
      setAnimation(recolorLottie(animationData, styles));
    };
    update();

    const observer = new MutationObserver(update);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme"],
    });
    return () => observer.disconnect();
  }, [animationData]);

  useEffect(() => {
    const handle = lottieRef.current;
    if (!handle) return;
    if (reducedMotion || !inView) {
      handle.pause();
    } else {
      handle.play();
    }
  }, [inView, reducedMotion]);

  const subscriptions = useMemo(
    () => ({
      complete: () => onComplete?.(),
      error: () => setFailed(true),
    }),
    [onComplete],
  );

  const showAnimation = inView && !reducedMotion && !failed;

  return (
    <span
      ref={wrapperRef}
      className={cn("relative inline-flex shrink-0", className)}
      aria-hidden="true"
    >
      {showAnimation ? (
        <Lottie
          src={animation}
          loop={loop}
          autoplay
          lottieRef={lottieRef}
          subscriptions={subscriptions}
          className="absolute inset-0 h-full w-full"
        />
      ) : null}
      {!showAnimation && fallback ? <span className="absolute inset-0">{fallback}</span> : null}
    </span>
  );
}
