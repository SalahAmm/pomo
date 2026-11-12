import type { Metadata } from "next";
import { StreakOverview } from "@/features/streak/streak-overview";
import { StatsOverview } from "@/features/stats/overview";
import { parseStatsParams } from "@/features/stats/periods";
import { StatsPlanning } from "@/features/stats/planning";
import { getStatsData } from "@/features/stats/service";
import { StatsViewTabs } from "@/features/stats/stats-controls";
import { StatsTrends } from "@/features/stats/trends";

export const metadata: Metadata = {
  title: "Stats",
};

export default async function StatsPage(props: PageProps<"/stats">) {
  const params = await props.searchParams;
  const { period, view, requestedDateKey } = parseStatsParams(params);
  const data = await getStatsData({ period, view, dateKey: requestedDateKey });

  return (
    <div className="pb-4">
      <header>
        <p className="micro-label text-signal-strong">Stats</p>
        <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
          The work adds up.
        </h1>
        <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">
          Streaks stay all-time. Focus time follows the period you choose.
        </p>
      </header>

      <StreakOverview streak={data.streak} className="mt-6" />
      <StatsViewTabs view={data.view} range={data.range} />

      {data.view === "overview" ? <StatsOverview data={data} /> : null}
      {data.view === "trends" ? <StatsTrends data={data} /> : null}
      {data.view === "planning" ? <StatsPlanning data={data} /> : null}
    </div>
  );
}
