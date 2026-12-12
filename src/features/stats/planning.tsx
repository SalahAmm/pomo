import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { EstimateAccuracyPanel } from "./estimate-accuracy";
import type { StatsData } from "./compute";
import { StatsPeriodControls, type StatsControlHandlers } from "./stats-controls";

export function StatsPlanning({
  data,
  controls,
}: {
  data: StatsData;
  controls: Pick<StatsControlHandlers, "onPeriodChange" | "onDateChange" | "onToday">;
}) {
  const { summary } = data;

  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro-label text-muted">Planning period</p>
          <p className="text-muted mt-1 text-[10px]">{data.range.rangeLabel}</p>
        </div>
        <StatsPeriodControls range={data.range} label="Planning period" {...controls} />
      </div>

      <section className="border-hairline bg-surface rounded-lg border p-5">
        <p className="micro-label text-muted">Planning</p>
        <h2 className="text-ink mt-1 text-[14px] font-medium">Estimate accuracy</h2>
        <div className="mt-5 max-w-2xl">
          <EstimateAccuracyPanel accuracy={summary.estimateAccuracy} overruns={summary.overruns} />
        </div>
      </section>

      <section className="border-hairline bg-surface rounded-lg border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="micro-label text-muted">Planning</p>
            <h2 className="text-ink mt-1 text-[14px] font-medium">Tasks without estimates</h2>
          </div>
          <Link
            href="/tasks?view=all"
            className="text-muted hover:text-ink inline-flex items-center gap-1 text-[11px] transition-colors"
          >
            Review tasks
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
        {summary.tasksWithoutEstimate.length === 0 ? (
          <EmptyState
            title="Every open task has an estimate."
            description="That makes the next planning pass easier."
            className="mt-4"
          />
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {summary.tasksWithoutEstimate.slice(0, 12).map((task) => (
              <li key={task.id}>
                <Link
                  href={`/tasks?q=${encodeURIComponent(task.title)}`}
                  className="border-hairline text-ink-soft hover:border-hairline-strong hover:text-ink inline-flex h-7 items-center rounded-full border px-3 text-[11px] transition-colors"
                >
                  {task.title}
                </Link>
              </li>
            ))}
            {summary.tasksWithoutEstimate.length > 12 ? (
              <li className="text-muted inline-flex h-7 items-center px-2 text-[11px]">
                +{summary.tasksWithoutEstimate.length - 12} more
              </li>
            ) : null}
          </ul>
        )}
      </section>
    </div>
  );
}
