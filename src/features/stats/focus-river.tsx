"use client";

import { useMemo } from "react";
import { m } from "motion/react";
import { useAppReducedMotion } from "@/components/motion/motion-provider";
import { addDaysToKey, eachDayKey, formatMonthDay } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DayStat } from "./aggregate";

const WIDTH = 720;
const HEIGHT = 150;
const PAD_TOP = 14;
const PAD_BOTTOM = 22;

/**
 * The last 52 weeks of focus as one flowing river: height is focus time,
 * the bright segment is the current streak run. Decorative summary of data
 * that also lives in charts/tables below — the SVG itself is aria-hidden and
 * the figure carries a text equivalent.
 */
export function FocusRiver({
  days,
  today,
  streakStartKey,
  className,
}: {
  days: DayStat[];
  today: string;
  streakStartKey: string | null;
  className?: string;
}) {
  const reducedMotion = useAppReducedMotion();

  const model = useMemo(() => {
    const keys = eachDayKey(addDaysToKey(today, -363), today);
    const byKey = new Map(days.map((day) => [day.key, day.focusSeconds]));
    const values = keys.map((key) => byKey.get(key) ?? 0);
    const max = Math.max(3600, ...values);
    const total = values.reduce((sum, value) => sum + value, 0);
    const bestIndex = values.indexOf(Math.max(...values));
    const x = (index: number) => (index / (values.length - 1)) * WIDTH;
    const y = (value: number) =>
      HEIGHT - PAD_BOTTOM - (value / max) * (HEIGHT - PAD_TOP - PAD_BOTTOM);
    const line = values
      .map(
        (value, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(value).toFixed(1)}`,
      )
      .join(" ");
    const area = `${line} L${WIDTH},${HEIGHT} L0,${HEIGHT} Z`;

    let streakLine = "";
    if (streakStartKey) {
      const startIndex = keys.indexOf(streakStartKey);
      if (startIndex >= 0) {
        streakLine = values
          .slice(startIndex)
          .map(
            (value, offset) =>
              `${offset === 0 ? "M" : "L"}${x(startIndex + offset).toFixed(1)},${y(value).toFixed(1)}`,
          )
          .join(" ");
      }
    }

    return {
      line,
      area,
      streakLine,
      total,
      best: {
        key: keys[bestIndex]!,
        seconds: values[bestIndex]!,
        x: x(bestIndex),
        y: y(values[bestIndex]!),
      },
      todayPoint: { x: WIDTH, y: y(values[values.length - 1]!) },
      hasData: total > 0,
    };
  }, [days, today, streakStartKey]);

  const summary = model.hasData
    ? `Focus river for the last 52 weeks. ${formatMinutes(model.total / 60)} total. Best day ${formatMonthDay(model.best.key)}, ${formatMinutes(model.best.seconds / 60)}.`
    : "Focus river for the last 52 weeks. No focus sessions yet — the river fills as you study.";

  return (
    <figure
      role="img"
      aria-label={summary}
      className={cn(
        "border-hairline bg-surface relative overflow-hidden rounded-xl border p-5",
        className,
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro-label text-muted">Focus river · 52 weeks</p>
          <p className="text-ink tabular mt-1.5 text-[18px] leading-none font-medium">
            {model.hasData ? formatMinutes(model.total / 60) : "Dry riverbed"}
          </p>
        </div>
        {model.hasData ? (
          <p className="text-muted tabular text-[11px]">
            Best day {formatMonthDay(model.best.key)} · {formatMinutes(model.best.seconds / 60)}
          </p>
        ) : (
          <p className="text-muted text-[11px]">Complete a focus and the river starts to flow.</p>
        )}
      </div>

      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="mt-4 h-[130px] w-full"
        aria-hidden="true"
      >
        {model.hasData ? (
          <>
            <path
              d="M0,96 L90,66 L180,84 L270,48 L360,76 L450,44 L540,72 L630,54 L720,68 L720,150 L0,150 Z"
              fill="var(--surface-3)"
              opacity="0.65"
              aria-hidden="true"
            />
            <path
              d="M0,112 L110,88 L220,102 L330,72 L440,96 L550,74 L720,92 L720,150 L0,150 Z"
              fill="var(--signal-soft)"
              opacity="0.55"
              aria-hidden="true"
            />
            <path d={model.area} fill="var(--signal)" opacity="0.1" />
            <m.path
              d={model.line}
              fill="none"
              stroke="var(--signal)"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              initial={reducedMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 1.1, ease: [0.22, 1, 0.36, 1] }}
            />
            {model.streakLine ? (
              <path
                d={model.streakLine}
                fill="none"
                stroke="var(--signal-strong)"
                strokeWidth="3.5"
                strokeLinejoin="round"
                strokeLinecap="round"
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            <circle cx={model.best.x} cy={model.best.y} r="3.5" fill="var(--signal)" />
            <circle
              cx={model.todayPoint.x}
              cy={model.todayPoint.y}
              r="4"
              fill="var(--signal-strong)"
              stroke="var(--surface)"
              strokeWidth="1.5"
            />
          </>
        ) : (
          <path
            d={`M0,${HEIGHT - PAD_BOTTOM} L${WIDTH},${HEIGHT - PAD_BOTTOM}`}
            stroke="var(--hairline-strong)"
            strokeWidth="1.5"
            strokeDasharray="5 6"
          />
        )}
      </svg>
      <figcaption className="text-muted mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px]">
        <span>Height = focus time per day</span>
        {streakStartKey ? <span>Bold stretch = current streak</span> : null}
      </figcaption>
    </figure>
  );
}
