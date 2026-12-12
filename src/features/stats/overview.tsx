import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { DaySessions } from "./day-sessions";
import { FocusChart } from "./focus-chart";
import type { StatsData } from "./compute";
import { PeriodHero } from "./period-hero";
import { ProjectBreakdown } from "./project-breakdown";
import { StatsPeriodControls, type StatsControlHandlers } from "./stats-controls";
import { WeekdayRhythm } from "./weekday-rhythm";

export function StatsOverview({
  data,
  controls,
}: {
  data: StatsData;
  controls: Pick<StatsControlHandlers, "onPeriodChange" | "onDateChange" | "onToday">;
}) {
  const { summary, settings } = data;

  return (
    <div>
      <section
        aria-labelledby="focus-time-title"
        className="border-hairline bg-surface mt-5 rounded-lg border p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p id="focus-time-title" className="micro-label text-muted">
              Focus time
            </p>
            <p className="text-muted mt-1 text-[10px]">{data.range.headerLabel}</p>
          </div>
          <StatsPeriodControls range={data.range} {...controls} />
        </div>

        <div className="mt-5">
          <PeriodHero
            summary={summary}
            comparison={data.comparison}
            range={data.range}
            goalMinutes={settings.dailyGoalMinutes}
          />
        </div>

        <div className="border-hairline mt-5 border-t pt-5">
          <FocusChart
            key={`${data.period}-${data.dateKey ?? "all"}`}
            points={data.focusPoints}
            period={data.period}
            goalMinutes={settings.dailyGoalMinutes}
          />
        </div>

        {summary.totalSessions === 0 ? (
          <div className="border-hairline mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md border border-dashed px-4 py-3">
            <p className="text-muted text-[11px]">No focus sessions in this period yet.</p>
            <Link
              href="/focus"
              className="text-signal-strong inline-flex items-center gap-1 text-[11px] font-medium hover:underline"
            >
              Start a focus block
              <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
        ) : null}
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <section className="border-hairline bg-surface rounded-lg border p-5">
          <p className="micro-label text-muted">Projects</p>
          <h2 className="text-ink mt-1 text-[14px] font-medium">Where time went</h2>
          <div className="mt-5">
            <ProjectBreakdown projects={summary.projects} />
          </div>
        </section>

        <section className="border-hairline bg-surface rounded-lg border p-5">
          <p className="micro-label text-muted">Rhythm</p>
          <h2 className="text-ink mt-1 text-[14px] font-medium">When focus happens</h2>
          <div className="mt-5">
            <WeekdayRhythm rhythm={data.rhythm} />
          </div>
        </section>
      </div>

      {data.period === "day" ? (
        <section className="border-hairline bg-surface mt-5 rounded-lg border p-5">
          <DaySessions sessions={data.sessionRows} timeZone={settings.timeZone} />
        </section>
      ) : null}
    </div>
  );
}
