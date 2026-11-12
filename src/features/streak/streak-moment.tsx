"use client";

import { useEffect, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import keptAnimation from "@/components/motion/lottie-assets/streak-kept.json";
import milestoneAnimation from "@/components/motion/lottie-assets/streak-milestone.json";
import { LottiePlayer } from "@/components/motion/lottie-player";
import { cn } from "@/lib/utils";
import { nextStreakAfterFocus, type StreakAfterFocus, type StreakSummary } from "./streak";
import { FOCUS_COMPLETED_EVENT, isFocusCompletedEvent } from "./moment-event";

export function StreakMoment({
  streak,
  today,
  timeZone,
  className,
}: {
  streak: StreakSummary;
  today: string;
  timeZone: string;
  className?: string;
}) {
  const [moment, setMoment] = useState<StreakAfterFocus | null>(null);

  useEffect(() => {
    const onFocusCompleted = (event: Event) => {
      if (!isFocusCompletedEvent(event) || event.detail.mode !== "focus") return;
      const next = nextStreakAfterFocus(streak, today, event.detail.startedAt, timeZone);
      if (next) {
        setMoment(next);
      }
    };
    window.addEventListener(FOCUS_COMPLETED_EVENT, onFocusCompleted);
    return () => window.removeEventListener(FOCUS_COMPLETED_EVENT, onFocusCompleted);
  }, [streak, timeZone, today]);

  useEffect(() => {
    if (!moment) return;
    const timeout = window.setTimeout(() => setMoment(null), 8000);
    return () => window.clearTimeout(timeout);
  }, [moment]);

  if (!moment) return null;

  const milestone = moment.milestone !== null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "border-signal/25 bg-signal-soft/50 flex items-center gap-3 rounded-md border px-3.5 py-3",
        className,
      )}
    >
      <LottiePlayer
        animationData={milestone ? milestoneAnimation : keptAnimation}
        loop={false}
        className="h-11 w-11 shrink-0"
        fallback={
          <span className="bg-signal/10 text-signal-strong grid h-full w-full place-items-center rounded-full">
            {milestone ? (
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Check className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
        }
      />
      <div className="min-w-0">
        <p className="micro-label text-signal-strong">
          {milestone ? "Milestone reached" : "Streak kept"}
        </p>
        <p className="text-ink mt-1 text-[13px] leading-snug">
          {moment.current === 1
            ? "Day one is in the books."
            : `${moment.current} days in a row. Today is counted.`}
        </p>
      </div>
    </div>
  );
}
