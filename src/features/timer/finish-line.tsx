import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FinishLineProps {
  /** Elapsed fraction of the session, 0–1. */
  progress: number;
  finished?: boolean;
  paused?: boolean;
  className?: string;
}

/**
 * A line that shrinks toward the finish flag as time runs out: the segment
 * ahead of the ember dot is the time remaining, the segment behind is elapsed.
 * Purely presentational — `progress` comes from the timer state machine, and
 * callers that want a gliding line update it per animation frame.
 */
export function FinishLine({
  progress,
  finished = false,
  paused = false,
  className,
}: FinishLineProps) {
  const clamped = Math.max(0, Math.min(1, progress));
  const pct = `${clamped * 100}%`;

  return (
    <div
      role="progressbar"
      aria-label={finished ? "Session finished" : "Time remaining"}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cn("relative h-6", className)}
    >
      {/* Remaining track: shrinks as the dot advances to the flag. */}
      <div className="bg-surface-3 absolute top-1/2 right-0 left-0 h-[3px] -translate-y-1/2 rounded-full" />
      {/* Elapsed segment behind the dot. */}
      <div
        data-testid="finish-line-elapsed"
        className={cn(
          "absolute top-1/2 left-0 h-[3px] -translate-y-1/2 rounded-full",
          finished ? "bg-positive" : "bg-signal",
        )}
        style={{ width: pct }}
      />
      {/* Ember dot riding the line toward the finish. */}
      <div
        data-testid="finish-line-dot"
        className={cn(
          "absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full shadow-sm ring-2 ring-[var(--surface)]",
          finished ? "bg-positive" : paused ? "bg-muted-2" : "bg-signal",
          finished && "animate-pulse-soft",
        )}
        style={{ left: pct }}
      />
      {/* Finish flag. */}
      <div
        className={cn(
          "absolute top-1/2 right-0 flex translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full p-1",
          finished ? "text-positive-soft bg-positive" : "bg-ink text-ground",
        )}
      >
        <Flag className="h-3 w-3" aria-hidden="true" />
        <span className="sr-only">Finish</span>
      </div>
    </div>
  );
}
