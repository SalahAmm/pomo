import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LeaderboardShell } from "@/features/leaderboard/leaderboard-shell";
import { getLeaderboardData } from "@/features/leaderboard/service";

export const metadata: Metadata = {
  title: "Leaderboard",
};

export default async function LeaderboardPage() {
  const data = await getLeaderboardData();

  if (!data.enabled) {
    return (
      <div className="pb-4">
        <header>
          <p className="micro-label text-signal-strong">Leaderboard</p>
          <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
            Race the day.
          </h1>
        </header>
        <section className="border-hairline bg-surface mt-6 rounded-lg border px-5 py-8 text-center">
          <p className="text-ink text-[14px] font-medium">The leaderboard is off.</p>
          <p className="text-muted mx-auto mt-1.5 max-w-sm text-[12px] leading-relaxed">
            Turn it on to race 30 simulated study partners on today&apos;s focus time.
          </p>
          <Button asChild variant="secondary" size="sm" className="mt-4">
            <Link href="/settings">Open settings</Link>
          </Button>
        </section>
      </div>
    );
  }

  return <LeaderboardShell data={data} />;
}
