import Link from "next/link";
import { ArrowRight, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatSecondsAsMinutes } from "@/lib/format";
import { BotAvatar } from "./leaderboard-row";
import type { TodayRace } from "./service";

export function RaceCard({ race }: { race: TodayRace | null }) {
  if (!race) {
    return null;
  }
  return (
    <section
      aria-label="Today's race"
      className="border-hairline bg-surface mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 rounded-lg border px-4 py-3"
    >
      <div className="min-w-0">
        <p className="micro-label text-signal-strong flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          Today&apos;s race
        </p>
        <p className="text-ink mt-1.5 truncate text-[13px] font-medium">
          {race.leaders
            .map(
              (leader) => `${leader.name.split(" ")[0]} ${formatSecondsAsMinutes(leader.seconds)}`,
            )
            .join(" · ")}
        </p>
        <p className="text-muted mt-0.5 text-[11px]">
          You&apos;re #{race.yourRank} with {formatSecondsAsMinutes(race.yourSeconds)}
          {race.aheadName
            ? ` — ${formatSecondsAsMinutes(race.gapSeconds)} behind ${race.aheadName}`
            : race.yourSeconds > 0
              ? " — leading the board"
              : ""}
          {race.behindName
            ? ` · ${formatSecondsAsMinutes(race.behindGapSeconds)} ahead of ${race.behindName}`
            : ""}
        </p>
        {race.rival && race.leagueName ? (
          <p className="text-muted mt-0.5 text-[11px]">
            Weekly rival: <span className="text-ink font-medium">{race.rival.name}</span>{" "}
            {race.rival.mode === "chase"
              ? `${race.rival.scoreGap} pts ahead in ${race.leagueName} (#${race.leagueRank})`
              : `defend #1 in ${race.leagueName}`}
          </p>
        ) : null}
      </div>
      <div className="ml-auto flex items-center gap-2">
        <span className="sr-only">Leaders: {race.leaders.map((l) => l.name).join(", ")}</span>
        <span aria-hidden="true" className="hidden items-center -space-x-1.5 sm:flex">
          {race.leaders.map((leader) => (
            <span key={leader.name} className="ring-surface rounded-full ring-2">
              <BotAvatar name={leader.name} color={leader.color} seed={leader.slug} size="sm" />
            </span>
          ))}
        </span>
        <Button asChild variant="secondary" size="sm">
          <Link href="/leaderboard">
            View leaderboard
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
