import { StreakHistory } from "@/features/streak/streak-history";
import type { DayStat } from "./aggregate";
import { FocusRiver } from "./focus-river";
import { PersonalRecordsPanel } from "./personal-records";
import { SessionQuality } from "./session-quality";
import type { StatsData } from "./compute";
import { TrendChart } from "./trend-chart";

export function StatsTrends({
  data,
  days,
  today,
  streakStartKey,
}: {
  data: StatsData;
  days: DayStat[];
  today: string;
  streakStartKey: string | null;
}) {
  return (
    <div className="mt-5 space-y-5">
      <FocusRiver days={days} today={today} streakStartKey={streakStartKey} />
      <section className="border-hairline bg-surface rounded-lg border p-5">
        <StreakHistory
          history={data.streakHistory}
          dailyGoalMinutes={data.settings.dailyGoalMinutes}
        />
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
        <section className="border-hairline bg-surface rounded-lg border p-5">
          <p className="micro-label text-muted">Trend</p>
          <h2 className="text-ink mt-1 text-[14px] font-medium">Twelve weeks</h2>
          <div className="mt-5">
            <TrendChart weeks={data.weeklyTrend} />
          </div>
        </section>

        <section className="border-hairline bg-surface rounded-lg border p-5">
          <p className="micro-label text-muted">Records</p>
          <h2 className="text-ink mt-1 text-[14px] font-medium">Personal bests</h2>
          <div className="mt-5">
            <PersonalRecordsPanel records={data.records} />
          </div>
        </section>
      </div>

      <section className="border-hairline bg-surface rounded-lg border p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="micro-label text-muted">All time</p>
            <h2 className="text-ink mt-1 text-[14px] font-medium">How sessions end</h2>
          </div>
          <p className="text-muted text-[10px]">
            {data.allTimeSummary.totalSessions} focus{" "}
            {data.allTimeSummary.totalSessions === 1 ? "session" : "sessions"}
          </p>
        </div>
        <div className="mt-5">
          <SessionQuality summary={data.allTimeSummary} />
        </div>
      </section>
    </div>
  );
}
