"use client";

import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { cn } from "@/lib/utils";

export type EmberMood =
  "sleep" | "idle" | "focus" | "paused" | "celebrate" | "at-risk" | "rescued" | "milestone";

/**
 * The Ember companion as a hand-layered paper-cut character.
 *
 * Built from irregular, hand-tuned silhouette paths (three flame strata with
 * offset paper shadows), a deterministic flicker, and per-mood face/accessory
 * marks. Colors come only from theme tokens, so the character re-skins with
 * every palette. State changes animate with springs; reduced motion renders
 * the same still with no loop.
 */
export function EmberCharacter({
  mood = "idle",
  className,
  label,
}: {
  mood?: EmberMood;
  className?: string;
  label?: string;
}) {
  const reducedMotion = useAppReducedMotion();

  const bodyAnimate = reducedMotion
    ? { y: 0, scale: 1, rotate: 0 }
    : mood === "celebrate" || mood === "milestone"
      ? { y: [0, -9, 0, -4, 0], scale: [1, 1.06, 1, 1.03, 1], rotate: [0, -3, 2, 0, 0] }
      : mood === "focus"
        ? { y: [0, -2, 0], scale: 1, rotate: 0 }
        : mood === "at-risk"
          ? { y: [0, -1, 0, -2, 0], scale: [1, 0.985, 1, 0.99, 1], rotate: [0, 1.5, -1.5, 0, 0] }
          : mood === "paused"
            ? { y: 2, scale: 0.99, rotate: -2 }
            : mood === "sleep"
              ? { y: [0, 1, 0], scale: 1, rotate: -2 }
              : { y: [0, -3, 0], scale: 1, rotate: 0 };

  // Keyframes require a tween (springs accept only two frames in Motion).
  // One settle per mood change — never an ambient loop (art bible: stillness).
  const transition = { type: "tween" as const, duration: 0.65, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center", className)}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 140 140" className="h-full w-full" aria-hidden="true">
        {/* ground shadow */}
        <ellipse cx="70" cy="122" rx="34" ry="7" fill="var(--ink)" opacity="0.14" />

        {mood === "rescued" ? (
          <g aria-hidden="true">
            <path d="M22 118 L118 112 L116 120 L24 126 Z" fill="var(--surface-3)" />
            <path d="M30 118 L110 113" stroke="var(--hairline-strong)" strokeWidth="1.5" />
          </g>
        ) : null}

        <m.g
          animate={bodyAnimate}
          transition={transition}
          style={{ transformOrigin: "70px 118px" }}
        >
          {/* back paper strata */}
          <path
            d="M70 14 C78 34 98 46 98 74 C98 100 84 116 70 116 C56 116 42 100 42 74 C42 56 56 42 63 30 C64 42 68 48 73 51 C69 38 67 27 70 14 Z"
            fill="var(--signal)"
            opacity="0.55"
            transform="translate(5 3)"
          />
          {/* main silhouette */}
          <path
            d="M66 8 C73 28 94 42 94 72 C94 99 82 114 66 114 C50 114 38 98 38 72 C38 54 52 40 59 26 C60 38 64 45 69 48 C65 34 63 22 66 8 Z"
            fill="var(--signal)"
          />
          {/* inner flame */}
          <path
            d="M66 42 C71 54 82 62 82 76 C82 90 74 99 65 99 C56 99 49 90 49 77 C49 65 59 56 66 42 Z"
            fill="var(--signal-soft)"
          />
          {/* paper highlight cut */}
          <path
            d="M52 58 C50 70 52 82 58 90 C54 78 54 66 58 56 Z"
            fill="var(--surface)"
            opacity="0.5"
          />

          {/* face per mood */}
          {mood === "celebrate" || mood === "milestone" || mood === "rescued" ? (
            <g stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M56 72 q5 -5 10 0" />
              <path d="M74 72 q5 -5 10 0" />
              <path d="M64 84 q6 5 12 0" />
            </g>
          ) : mood === "sleep" ? (
            <g stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" fill="none">
              <path d="M56 74 h10" />
              <path d="M74 74 h10" />
              <circle cx="71" cy="86" r="3" fill="var(--ink)" stroke="none" />
            </g>
          ) : mood === "at-risk" ? (
            <g fill="var(--ink)">
              <circle cx="61" cy="73" r="3.2" />
              <circle cx="79" cy="73" r="3.2" />
              <ellipse cx="70" cy="86" rx="3.4" ry="4.4" />
            </g>
          ) : (
            <g fill="var(--ink)">
              <circle cx="61" cy="73" r="3" />
              <circle cx="79" cy="73" r="3" />
              {mood === "paused" ? (
                <path d="M64 86 h12" stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round" />
              ) : (
                <path
                  d="M65 84 q5 4 10 0"
                  stroke="var(--ink)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              )}
            </g>
          )}
          {mood === "focus" ? (
            <g stroke="var(--ink)" strokeWidth="2.4" strokeLinecap="round">
              <path d="M55 66 l12 3" fill="none" />
              <path d="M85 66 l-12 3" fill="none" />
            </g>
          ) : null}

          {/* pomodoro block carried while focusing */}
          {mood === "focus" ? (
            <g transform="rotate(-6 104 84)">
              <rect
                x="92"
                y="72"
                width="24"
                height="24"
                rx="3"
                fill="var(--surface)"
                stroke="var(--ink)"
                strokeWidth="2"
              />
              <circle
                cx="104"
                cy="84"
                r="6.5"
                fill="none"
                stroke="var(--signal)"
                strokeWidth="2.4"
              />
              <path
                d="M104 80 v4 l3 2"
                stroke="var(--signal)"
                strokeWidth="2"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          ) : null}
        </m.g>

        {/* mood accessories */}
        {mood === "sleep" ? (
          <g
            stroke="var(--muted)"
            strokeWidth="2.4"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M104 34 h10 l-10 10 h10" />
            <path d="M94 18 h8 l-8 8 h8" opacity="0.6" />
          </g>
        ) : null}
        {mood === "at-risk" ? (
          <path
            d="M112 44 C116 52 118 56 118 61 a6 6 0 1 1 -12 0 C106 56 108 52 112 44 Z"
            fill="var(--signal-soft)"
            stroke="var(--signal)"
            strokeWidth="1.8"
            aria-hidden="true"
          />
        ) : null}
        {mood === "celebrate" || mood === "milestone" ? (
          <g fill="var(--signal)" aria-hidden="true">
            <path d="M22 44 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z" />
            <path d="M116 30 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" opacity="0.75" />
            <path d="M124 66 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6 Z" opacity="0.55" />
          </g>
        ) : null}
      </svg>
    </span>
  );
}
