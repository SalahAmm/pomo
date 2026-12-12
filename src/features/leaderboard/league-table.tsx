"use client";

import { Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { dateKeyToNoonUtc, formatLongDate } from "@/lib/dates";
import { formatSecondsAsMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { BotAvatar, RankBadge } from "./leaderboard-row";
import type { LeagueView } from "./types";

export function LeagueTable({
  league,
  onSelectBot,
}: {
  league: LeagueView;
  onSelectBot?: (slug: string) => void;
}) {
  const you = league.standings.find((s) => s.id === "you") ?? league.standings[0];
  const weekLabel = formatLongDate(dateKeyToNoonUtc(league.weekStart), league.timeZone);

  function shareText(): string {
    const rivalLine = league.rival
      ? league.rival.mode === "chase"
        ? ` — chasing ${league.rival.name}, ${league.rival.scoreGap} pts behind`
        : ` — defending #1 vs ${league.rival.name}`
      : "";
    return `Pomo weekly league (${league.name}): I'm #${league.yourRank} of ${league.standings.length} with ${league.yourScore} pts (${formatSecondsAsMinutes(league.yourSeconds)} focused)${rivalLine}`;
  }

  async function copyResult() {
    try {
      await navigator.clipboard.writeText(shareText());
      toast.success("Week result copied");
    } catch {
      toast.error("Copy failed — clipboard unavailable");
    }
  }

  const previous = league.previous;

  return (
    <section
      aria-label="Weekly league standings"
      className="border-hairline bg-surface overflow-hidden rounded-lg border"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-2">
        <p className="micro-label text-signal-strong">Weekly league · {league.name}</p>
        <p className="text-muted text-[11px]">
          Week of {weekLabel} · top 2 promoted · bottom 2 relegated
        </p>
      </div>

      {previous ? (
        <p className="border-hairline bg-surface-2/60 text-ink-soft mx-3 mb-3 rounded-md border px-3 py-2 text-[12px] leading-relaxed">
          Last week in {previous.tierName}:{" "}
          {previous.championId === "you" ? "you won" : `${previous.championName} won`} · You
          finished #{previous.yourRank} ({previous.yourScore} pts).
          {previous.movedUp
            ? ` Promoted to ${league.name} this week.`
            : previous.movedDown
              ? ` Relegated to ${league.name} this week.`
              : ""}
        </p>
      ) : null}

      <ol className="divide-hairline divide-y">
        {league.standings.map((row) => {
          const isYou = row.id === "you";
          const zone =
            row.rank <= 2
              ? "promotion zone"
              : row.rank >= league.standings.length - 1
                ? "relegation zone"
                : null;
          return (
            <li
              key={row.id}
              aria-label={`Rank ${row.rank}, ${row.name}, ${row.score} points${zone ? `, ${zone}` : ""}`}
              className={cn(
                "flex items-center gap-3 px-4 py-2",
                isYou ? "bg-surface-2" : undefined,
                row.rank <= 2 && "shadow-[inset_3px_0_0_0_var(--positive)]",
                row.rank >= league.standings.length - 1 &&
                  "shadow-[inset_3px_0_0_0_var(--signal-strong)]",
              )}
            >
              {row.rank <= 3 ? (
                <RankBadge rank={row.rank} className="h-6 w-6 text-[11px]" />
              ) : (
                <span
                  className={cn(
                    "tabular w-6 shrink-0 text-center text-[12px] font-medium",
                    isYou ? "text-ink-soft" : "text-muted",
                  )}
                >
                  #{row.rank}
                </span>
              )}
              {isYou ? (
                <span
                  aria-hidden="true"
                  className="bg-signal-strong text-signal-on inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold"
                >
                  You
                </span>
              ) : (
                <BotAvatar name={row.name} color={row.color ?? ""} seed={row.id} size="sm" />
              )}
              <span className="min-w-0 flex-1">
                {onSelectBot && !isYou ? (
                  <button
                    type="button"
                    onClick={() => onSelectBot(row.id)}
                    aria-label={`View ${row.name} profile`}
                    className={cn(
                      "hover:text-ink truncate text-[13px]",
                      row.rank === 1 ? "text-ink font-semibold" : "font-medium",
                    )}
                  >
                    {row.name}
                  </button>
                ) : (
                  <span
                    className={cn(
                      "block truncate text-[13px]",
                      row.rank === 1 ? "text-ink font-semibold" : "font-medium",
                    )}
                  >
                    {row.name}
                  </span>
                )}
                <span className={cn("block text-[11px]", isYou ? "text-ink-soft" : "text-muted")}>
                  {formatSecondsAsMinutes(row.seconds)} focused
                  {row.rank <= 2 ? (
                    <span className="text-positive font-medium"> · Promotion zone</span>
                  ) : null}
                  {row.rank >= league.standings.length - 1 ? (
                    <span className="text-signal-strong font-medium"> · Relegation zone</span>
                  ) : null}
                </span>
              </span>
              <MovementIndicator movement={row.movement} />
              <span className="tabular shrink-0 text-[13px] font-semibold">{row.score} pts</span>
            </li>
          );
        })}
      </ol>

      <div className="border-hairline flex flex-wrap items-center gap-2 border-t px-4 py-3">
        <p className="text-muted text-[12px]">
          {league.rival ? (
            league.rival.mode === "chase" ? (
              <>
                Rival: <span className="text-ink font-medium">{league.rival.name}</span> is{" "}
                {league.rival.scoreGap} pts ahead this week.
              </>
            ) : (
              <>
                You lead the league —{" "}
                <span className="text-ink font-medium">{league.rival.name}</span> is{" "}
                {league.rival.scoreGap} pts behind. Defend #1.
              </>
            )
          ) : (
            "Finish a focus day to get a rival."
          )}
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="ml-auto"
          onClick={() => void copyResult()}
          aria-label="Copy week result to clipboard"
        >
          <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
          Copy week result
        </Button>
      </div>
      <span className="sr-only">
        Your score this week: {you?.score ?? league.yourScore} points, rank {league.yourRank}.
      </span>
    </section>
  );
}

function MovementIndicator({ movement }: { movement: number }) {
  if (movement > 0) {
    return (
      <span className="text-positive shrink-0 text-[11px] font-medium" aria-hidden="true">
        ▲{movement}
        <span className="sr-only">up {movement} places since yesterday</span>
      </span>
    );
  }
  if (movement < 0) {
    return (
      <span className="text-signal-strong shrink-0 text-[11px] font-medium" aria-hidden="true">
        ▼{Math.abs(movement)}
        <span className="sr-only">down {Math.abs(movement)} places since yesterday</span>
      </span>
    );
  }
  return (
    <span className="text-muted-2 shrink-0 text-[11px]" aria-hidden="true">
      —<span className="sr-only">no change since yesterday</span>
    </span>
  );
}
