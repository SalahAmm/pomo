import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatMonthDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { StreakEmber } from "./streak-ember";
import { streakMilestoneProgress, streakStatusCopy, type StreakSummary } from "./streak";
import { StreakTrail } from "./streak-trail";

export function StreakOverview({
  streak,
  className,
}: {
  streak: StreakSummary;
  className?: string;
}) {
  const status = streakStatusCopy(streak);
  const milestone = streakMilestoneProgress(streak.current);

  return (
    <section
      id="streak"
      className={cn(
        "border-hairline bg-surface scroll-mt-24 rounded-xl border p-5 sm:p-6",
        className,
      )}
      aria-labelledby="stats-streak-title"
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_178px] md:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 id="stats-streak-title" className="micro-label text-muted">
              Streak
            </h2>
            <span className="text-muted-2 text-[10px]">All time · not filtered</span>
          </div>
          <div className="mt-2 flex items-end gap-3">
            <span className="text-ink font-serif text-[clamp(3.4rem,7vw,5rem)] leading-[0.8] tracking-[-0.05em]">
              {streak.current}
            </span>
            <span className="text-muted mb-1.5 text-[11px] leading-tight">
              {streak.current === 1 ? "day" : "days"}
              <br />
              current
            </span>
          </div>
          <p className="text-ink-soft mt-3 max-w-xl text-[12px] leading-relaxed">
            {status.message}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <Button asChild variant="primary" size="sm">
              <Link href="/focus">
                {status.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
            <span className="text-muted text-[10px]">
              Longest {streak.longest}d · {streak.activeDays} active days
              {streak.rescuesAvailable > 0
                ? ` · ${streak.rescuesAvailable} rescue${streak.rescuesAvailable === 1 ? "" : "s"} ready`
                : streak.rescuedDays > 0
                  ? ` · ${streak.rescuedDays} rescued`
                  : ""}
              {streak.lastActiveKey ? ` · last ${formatMonthDay(streak.lastActiveKey)}` : ""}
            </span>
          </div>

          <div className="border-hairline mt-5 border-t pt-4">
            <div className="flex items-center justify-between gap-3">
              <p className="micro-label text-muted-2">Last 7 days</p>
              <p className="text-muted text-[10px]">
                {milestone.next ? `${milestone.next} day milestone` : "All milestones earned"}
              </p>
            </div>
            <StreakTrail days={streak.last7Days} className="mt-2.5 max-w-sm" />
          </div>
        </div>

        <div className="flex items-center justify-center md:justify-end">
          <StreakEmber current={streak.current} size="lg" />
        </div>
      </div>
    </section>
  );
}
