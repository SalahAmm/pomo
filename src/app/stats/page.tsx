import type { Metadata } from "next";
import { connection } from "next/server";
import { StatsShell } from "@/features/stats/stats-shell";
import { parseStatsParams } from "@/features/stats/periods";
import { getStatsDataset } from "@/features/stats/service";
import { StreakOverview } from "@/features/streak/streak-overview";
import { buildStreakSummary } from "@/features/streak/streak";

export const metadata: Metadata = {
  title: "Stats",
};

export default async function StatsPage(props: PageProps<"/stats">) {
  await connection();
  const params = await props.searchParams;
  const { period, view, requestedDateKey } = parseStatsParams(params);
  const dataset = await getStatsDataset();
  const streak = buildStreakSummary(dataset.sessions, dataset.settings.timeZone, dataset.today);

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

      <StreakOverview streak={streak} className="mt-6" />
      <StatsShell
        dataset={dataset}
        streak={streak}
        initialPeriod={period}
        initialView={view}
        initialDateKey={requestedDateKey}
      />
    </div>
  );
}
