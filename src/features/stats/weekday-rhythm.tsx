import { AnimatedBar } from "@/components/motion/animated-bar";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RhythmStats } from "./aggregate";

const TIME_COLORS = ["bg-signal", "bg-signal/70", "bg-signal/45", "bg-signal/25"];

export function WeekdayRhythm({ rhythm }: { rhythm: RhythmStats }) {
  const maxWeekday = Math.max(1, ...rhythm.weekdays.map((day) => day.focusSeconds));
  const timeTotal = rhythm.timeOfDay.reduce((sum, bucket) => sum + bucket.focusSeconds, 0);

  return (
    <div className="grid gap-6 sm:grid-cols-2">
      <div>
        <p className="micro-label text-muted-2">By weekday</p>
        <div className="mt-3 space-y-2.5">
          {rhythm.weekdays.map((day) => (
            <div
              key={day.weekday}
              className="grid grid-cols-[30px_minmax(0,1fr)_44px] items-center gap-2"
            >
              <span className="text-muted text-[10px]">{day.label}</span>
              <AnimatedBar
                value={day.focusSeconds / maxWeekday}
                label={`${day.label}: ${formatMinutes(day.focusSeconds / 60)} across ${
                  day.sessions
                } ${day.sessions === 1 ? "session" : "sessions"}`}
                trackClassName="bg-surface-3 h-2 overflow-hidden rounded-full"
                className="bg-signal rounded-full"
              />
              <span className="tabular text-muted-2 text-right text-[9px]">
                {formatMinutes(day.focusSeconds / 60)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div>
        <p className="micro-label text-muted-2">By time of day</p>
        <div
          className="bg-surface-3 mt-3 flex h-2 overflow-hidden rounded-full"
          role="img"
          aria-label={
            timeTotal > 0
              ? rhythm.timeOfDay
                  .map((bucket) => `${bucket.label}: ${formatMinutes(bucket.focusSeconds / 60)}`)
                  .join(". ")
              : "No focus time yet"
          }
        >
          {rhythm.timeOfDay.map((bucket, index) =>
            bucket.focusSeconds > 0 ? (
              <span
                key={bucket.key}
                className={cn("animate-fade-in h-full", TIME_COLORS[index])}
                style={{
                  width: `${(bucket.focusSeconds / timeTotal) * 100}%`,
                  animationDelay: `${index * 40}ms`,
                }}
              />
            ) : null,
          )}
        </div>

        <div className="mt-3 space-y-2">
          {rhythm.timeOfDay.map((bucket, index) => (
            <div key={bucket.key} className="flex items-center justify-between gap-2 text-[10px]">
              <span className="text-muted flex min-w-0 items-center gap-1.5">
                <span
                  className={cn("h-2 w-2 shrink-0 rounded-[2px]", TIME_COLORS[index])}
                  aria-hidden="true"
                />
                <span className="truncate">{bucket.label}</span>
                <span className="text-muted-2 shrink-0">{bucket.range}</span>
              </span>
              <span className="tabular text-muted-2 shrink-0">
                {formatMinutes(bucket.focusSeconds / 60)}
              </span>
            </div>
          ))}
        </div>

        {timeTotal === 0 ? (
          <p className="text-muted-2 mt-3 text-[10px]">No focus time yet.</p>
        ) : null}
      </div>
    </div>
  );
}
