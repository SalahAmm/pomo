import { WeekRidge } from "@/components/scenes/week-ridge";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { RhythmStats } from "./aggregate";

const TIME_COLORS = ["bg-signal", "bg-signal/70", "bg-signal/45", "bg-signal/25"];

export function WeekdayRhythm({ rhythm }: { rhythm: RhythmStats }) {
  const timeTotal = rhythm.timeOfDay.reduce((sum, bucket) => sum + bucket.focusSeconds, 0);

  return (
    <div>
      <p className="micro-label text-muted-2">By weekday</p>
      <div className="mt-3">
        <WeekRidge rhythm={rhythm} />
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-label="Focus time by weekday">
        {rhythm.weekdays.map((day) => (
          <li key={day.weekday} className="text-muted text-[10px]">
            <span className="text-ink-soft font-medium">{day.label}</span>{" "}
            <span className="tabular">{formatMinutes(day.focusSeconds / 60)}</span>
          </li>
        ))}
      </ul>
      <div className="border-hairline mt-6 border-t pt-5">
        <p className="micro-label text-muted-2">By time of day</p>
        <div
          className="bg-surface-3 mt-3 flex h-3 overflow-hidden rounded-[3px]"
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
