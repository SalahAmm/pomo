import emberAnimation from "@/components/motion/lottie-assets/streak-ember.json";
import { LottiePlayer } from "@/components/motion/lottie-player";
import { streakMilestoneProgress } from "./streak";
import { cn } from "@/lib/utils";

const SIZES = {
  sm: "h-16 w-16",
  md: "h-28 w-28",
  lg: "h-44 w-44",
  xl: "h-56 w-56 sm:h-64 sm:w-64",
} as const;

export function StreakEmber({
  current,
  size = "md",
  showRing = true,
  className,
}: {
  current: number;
  size?: keyof typeof SIZES;
  showRing?: boolean;
  className?: string;
}) {
  const { next, progress } = streakMilestoneProgress(current);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;

  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center",
        SIZES[size],
        className,
      )}
      aria-hidden="true"
    >
      {showRing ? (
        <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90">
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="stroke-hairline fill-none"
            strokeWidth="1"
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            className="stroke-signal fill-none transition-[stroke-dashoffset] duration-700 ease-[var(--ease-signal)]"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
          />
        </svg>
      ) : null}
      <LottiePlayer
        animationData={emberAnimation}
        loop={false}
        className="absolute inset-[18%]"
        fallback={
          <span className="absolute inset-[12%] grid place-items-center">
            <span
              className="h-[78%] w-[58%] opacity-80"
              style={{
                borderRadius: "50% 50% 44% 44% / 62% 62% 38% 38%",
                background:
                  "radial-gradient(ellipse at 50% 72%, var(--signal) 0%, var(--signal) 28%, var(--signal-soft) 56%, transparent 74%)",
                filter: "blur(0.5px)",
              }}
            />
          </span>
        }
      />
      <span
        className="pointer-events-none absolute inset-[18%] rounded-full opacity-30 blur-2xl"
        style={{ backgroundColor: "var(--signal)" }}
      />
      {next !== null ? (
        <span className="sr-only">
          {current} day streak. {next - current} days to the next milestone.
        </span>
      ) : (
        <span className="sr-only">{current} day streak. Every milestone earned.</span>
      )}
    </span>
  );
}
