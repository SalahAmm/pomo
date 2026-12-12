import Link from "next/link";
import { ArrowRight, Flame, ShieldCheck, Trophy } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { EmberCharacter, type EmberMood } from "@/components/scenes/ember-character";
import { JourneyTrail } from "@/components/scenes/journey-trail";
import { TerrainLayers } from "@/components/scenes/terrain";
import { Button } from "@/components/ui/button";
import { formatMonthDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import {
  STREAK_MILESTONES,
  streakMilestoneProgress,
  streakStatusCopy,
  type StreakSummary,
} from "./streak";
import { StreakTrail } from "./streak-trail";

const TONE_CLASSES = {
  active: {
    chip: "bg-signal/10 text-signal-strong",
    dot: "bg-signal",
  },
  "at-risk": {
    chip: "bg-signal-soft text-signal-ink",
    dot: "bg-signal animate-pulse-soft",
  },
  none: {
    chip: "bg-surface-2 text-ink-soft",
    dot: "bg-muted-2",
  },
} as const;

function emberMood(streak: StreakSummary): EmberMood {
  if (streak.todayStatus === "at-risk") return "at-risk";
  if (streak.todayStatus === "none") return "sleep";
  return (STREAK_MILESTONES as readonly number[]).includes(streak.current)
    ? "milestone"
    : "celebrate";
}

export function StreakStage({ streak, className }: { streak: StreakSummary; className?: string }) {
  const status = streakStatusCopy(streak);
  const tones = TONE_CLASSES[status.tone];
  const milestone = streakMilestoneProgress(streak.current);
  const lastActive = streak.lastActiveKey ? formatMonthDay(streak.lastActiveKey) : "No focus yet";

  return (
    <section
      className={cn(
        "border-hairline bg-surface relative overflow-hidden rounded-xl border",
        className,
      )}
      aria-labelledby="today-streak-title"
    >
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-40 opacity-70"
        aria-hidden="true"
      >
        <TerrainLayers className="h-full w-full" />
      </div>
      <div className="relative grid gap-7 p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p id="today-streak-title" className="micro-label text-muted">
              Current streak
            </p>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-medium",
                tones.chip,
              )}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", tones.dot)} aria-hidden="true" />
              {status.label}
            </span>
          </div>

          <div className="mt-3 flex items-end gap-3">
            <CountUp
              value={streak.current}
              className="text-ink font-serif text-[clamp(5.2rem,14vw,9rem)] leading-[0.76] tracking-[-0.06em]"
            />
            <span className="text-muted mb-2 text-[11px] leading-tight">
              {streak.current === 1 ? "day" : "days"}
              <br />
              in a row
            </span>
          </div>

          <p className="text-ink-soft mt-4 max-w-lg text-[13px] leading-relaxed">
            {status.message}
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Button asChild variant="primary" size="sm">
              <Link href="/focus">
                {status.cta}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="quiet" size="sm">
              <Link href="/stats?view=trends">See history</Link>
            </Button>
            {streak.rescuesAvailable > 0 ? (
              <span className="bg-positive-soft text-positive inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-medium">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {streak.rescuesAvailable} rescue{streak.rescuesAvailable === 1 ? "" : "s"} ready
              </span>
            ) : null}
          </div>

          <div className="border-hairline mt-6 border-t pt-4">
            <div className="flex items-center justify-between gap-3">
              <p className="micro-label text-muted-2">Last 7 days</p>
              <p className="text-muted text-[10px]">One focus keeps a day.</p>
            </div>
            <StreakTrail days={streak.last7Days} className="mt-3 max-w-sm" />
          </div>

          <div className="mt-6">
            <div className="flex items-center justify-between gap-3">
              <p className="micro-label text-muted-2">Milestone trail</p>
              <p className="text-muted text-[10px]">
                {milestone.next
                  ? `${milestone.next - streak.current} to go`
                  : "All stations reached"}
              </p>
            </div>
            <JourneyTrail current={streak.current} className="mt-2" />
          </div>
        </div>

        <div className="flex flex-row items-center justify-between gap-4 lg:flex-col lg:items-end">
          <EmberCharacter
            mood={emberMood(streak)}
            className="h-44 w-44 shrink-0 lg:h-60 lg:w-60"
            label={`Your Ember is ${
              streak.todayStatus === "at-risk"
                ? "worried about today's open streak day"
                : streak.todayStatus === "none"
                  ? "sleeping until your first focus"
                  : "celebrating today's kept streak"
            }`}
          />
          <div className="w-full min-w-0 lg:max-w-[250px]">
            <div className="border-hairline bg-ground/60 rounded-md border p-3.5 backdrop-blur-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="micro-label text-muted-2">Next milestone</span>
                <Trophy className="text-muted h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <p className="text-ink mt-1.5 text-[15px] font-medium">
                {milestone.next ? `${milestone.next} days` : "All earned"}
              </p>
              <div className="bg-surface-3 mt-2 h-1.5 overflow-hidden rounded-full">
                <div
                  className="bg-signal h-full rounded-full transition-[width] duration-700 ease-[var(--ease-signal)]"
                  style={{ width: `${Math.round(milestone.progress * 100)}%` }}
                />
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-3 gap-3 lg:grid-cols-1 lg:gap-2.5">
              <div>
                <dt className="text-muted-2 flex items-center gap-1 text-[9px] tracking-[0.12em] uppercase">
                  <Flame className="text-signal h-3.5 w-3.5" aria-hidden="true" />
                  Longest
                </dt>
                <dd className="text-ink tabular text-[13px]">{streak.longest}d</dd>
              </div>
              <div>
                <dt className="text-muted-2 text-[9px] tracking-[0.12em] uppercase">Active days</dt>
                <dd className="text-ink tabular text-[13px]">{streak.activeDays}</dd>
              </div>
              <div>
                <dt className="text-muted-2 text-[9px] tracking-[0.12em] uppercase">Last focus</dt>
                <dd className="text-ink text-[13px]">{lastActive}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}
