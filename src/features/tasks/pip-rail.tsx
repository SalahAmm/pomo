import { MAX_PIPS } from "@/lib/domain";
import { cn } from "@/lib/utils";

type PipSize = "xs" | "sm" | "md" | "lg";

const sizePixels: Record<PipSize, number> = {
  xs: 7,
  sm: 9,
  md: 11,
  lg: 14,
};

export interface PipRailProps {
  estimate: number;
  completed: number;
  currentProgress?: number;
  size?: PipSize;
  showLabel?: boolean;
  className?: string;
}

export function PipRail({
  estimate,
  completed,
  currentProgress = 0,
  size = "sm",
  showLabel = false,
  className,
}: PipRailProps) {
  const safeEstimate = Math.max(0, Math.round(estimate));
  const safeCompleted = Math.max(0, Math.round(completed));
  const overrun = Math.max(0, safeCompleted - safeEstimate);
  const px = sizePixels[size];

  if (safeEstimate <= 0) {
    return (
      <span
        className={cn("text-muted inline-flex items-center gap-1.5 text-[11px]", className)}
        role="img"
        aria-label={showLabel ? "Set estimate: no estimate set" : "No estimate set"}
      >
        <span
          className="border-hairline-strong rounded-full border border-dashed"
          style={{ width: px, height: px }}
        />
        {showLabel ? <span>Set estimate</span> : null}
      </span>
    );
  }

  if (safeEstimate > MAX_PIPS) {
    const fill = Math.min(1, safeCompleted / safeEstimate);
    return (
      <span
        className={cn("inline-flex items-center gap-2", className)}
        role="img"
        aria-label={
          showLabel
            ? `${safeCompleted}/${safeEstimate} — ${safeCompleted} of ${safeEstimate} pomodoros done`
            : `${safeCompleted} of ${safeEstimate} pomodoros done`
        }
      >
        <span className="bg-surface-3 relative h-1 w-10 overflow-hidden rounded-full">
          <span
            className="bg-signal absolute inset-y-0 left-0 rounded-full"
            style={{ width: `${fill * 100}%` }}
          />
          <span className="bg-hairline-strong absolute inset-y-0 right-0 w-px" />
        </span>
        <span className="tabular text-muted text-[11px]">
          {safeCompleted}/{safeEstimate}
        </span>
      </span>
    );
  }

  const pips = Array.from({ length: safeEstimate }, (_, index) => index);
  const left = Math.max(0, safeEstimate - safeCompleted);
  const summary =
    overrun > 0
      ? `${safeCompleted} of ${safeEstimate} pomodoros done, +${overrun} over`
      : `${safeCompleted} of ${safeEstimate} pomodoros done, ${left} left`;
  const label = showLabel ? `${safeCompleted}/${safeEstimate} — ${summary}` : summary;

  return (
    <span className={cn("inline-flex items-center gap-2", className)} role="img" aria-label={label}>
      <span className="inline-flex items-center gap-1" aria-hidden="true">
        {pips.map((index) => {
          const done = index < safeCompleted;
          const current = !done && index === safeCompleted;
          if (done) {
            return (
              <span
                key={index}
                className="bg-signal animate-pop-in inline-block"
                style={{
                  width: px,
                  height: px,
                  borderRadius: "46% 54% 52% 48% / 58% 50% 50% 42%",
                }}
              />
            );
          }
          if (current && currentProgress > 0) {
            const degrees = Math.max(0, Math.min(1, currentProgress)) * 360;
            return (
              <span
                key={index}
                className="relative inline-block rounded-full"
                style={{
                  width: px,
                  height: px,
                  background: `conic-gradient(var(--signal) ${degrees}deg, var(--hairline-strong) 0deg)`,
                }}
              >
                <span
                  className="bg-surface absolute rounded-full"
                  style={{ inset: Math.max(1.5, px * 0.22) }}
                />
              </span>
            );
          }
          return (
            <span
              key={index}
              className="border-hairline-strong inline-block rounded-full border"
              style={{ width: px, height: px }}
            />
          );
        })}
      </span>
      {showLabel ? (
        <span className="tabular text-muted inline-flex items-baseline gap-1 text-[11px]">
          <span className="text-ink-soft">
            {safeCompleted}/{safeEstimate}
          </span>
          {overrun > 0 ? <span className="text-signal-ink">+{overrun}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
