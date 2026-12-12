"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Trophy } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { formatLongDate, todayKey } from "@/lib/dates";
import { formatSecondsAsMinutes } from "@/lib/format";
import { FOCUS_COMPLETED_EVENT } from "@/features/streak/moment-event";
import { getBotProfileAction } from "./actions";
import { BotProfile } from "./bot-profile";
import { buildRaceEvents, formatRaceEventTime } from "./race-events";
import { BotAvatar, LeaderboardRow, PodiumStrip, type PodiumItem } from "./leaderboard-row";
import {
  MAX_BOT_DAY_SECONDS,
  elapsedSecondsAt,
  formatMinuteOfDay,
  liveMinutesInZone,
  statusAt,
  type BotStatus,
} from "./simulate";
import type { DayPlan, LeaderboardData, LeaderboardEntry } from "./types";

interface LiveBotRow {
  kind: "bot";
  entry: LeaderboardEntry;
  seconds: number;
  status: BotStatus;
}

interface LiveYouRow {
  kind: "you";
  seconds: number;
}

type LiveRow = LiveBotRow | LiveYouRow;

function blockProgressFor(plan: DayPlan, minuteOfDay: number): number | null {
  for (const block of plan.blocks) {
    if (minuteOfDay >= block.startMinute && minuteOfDay < block.endMinute) {
      return (minuteOfDay - block.startMinute) / (block.endMinute - block.startMinute);
    }
  }
  return null;
}

const MOOD_CHIP_LABELS: Record<string, string> = {
  surge: "Exam surge",
  slump: "Slump",
  cram: "Cramming",
};

function botStatusLabel(
  plan: DayPlan,
  status: BotStatus,
): { label: string; kind: "live" | "break" | "idle" } {
  switch (status.kind) {
    case "rest-day":
      return { label: plan.mood === "rest" ? "Rest day" : "No study today", kind: "idle" };
    case "before":
      return { label: `Starts ${formatMinuteOfDay(status.nextStartMinute)}`, kind: "idle" };
    case "focusing":
      return { label: `Focusing · ends ${formatMinuteOfDay(status.endsAtMinute)}`, kind: "live" };
    case "break":
      return { label: `Break · next ${formatMinuteOfDay(status.nextStartMinute)}`, kind: "break" };
    case "done":
      return { label: "Done for today", kind: "idle" };
  }
}

export function LeaderboardShell({ data }: { data: LeaderboardData }) {
  const router = useRouter();
  const [serverNowMs] = useState(() => new Date(data.serverNow).getTime());
  const [offsetMs] = useState(() => serverNowMs - Date.now());
  // Start from the server snapshot so first client render matches SSR exactly;
  // the interval below then advances from the corrected clock.
  const [nowMs, setNowMs] = useState(() => serverNowMs);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [fullProfile, setFullProfile] = useState<LeaderboardEntry | null>(null);

  // Full profile (with chart history) loads on open; the board ships slim entries.
  useEffect(() => {
    if (!selectedSlug) {
      return;
    }
    let cancelled = false;
    void getBotProfileAction(selectedSlug).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setFullProfile(result.data);
      } else {
        toast.error(result.error);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [selectedSlug]);
  const [filter, setFilter] = useState<string>(data.homeSquadSlug); // "all" | squadSlug
  const [view, setView] = useState<"today" | "week" | "lifetime">("today");
  const squadNameBySlug = useMemo(
    () => new Map(data.squads.map((s) => [s.slug, s.name])),
    [data.squads],
  );
  const refreshedForDate = useRef<string | null>(null);
  const prevYourRank = useRef<number | null>(null);
  const [prevRanks, setPrevRanks] = useState<Map<string, number>>(new Map());
  const [rankDeltas, setRankDeltas] = useState<Map<string, number>>(new Map());

  // Promotion moment: celebrate when the user's home tier changes between visits.
  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("pomo-home-tier");
      if (stored && stored !== data.homeSquadSlug) {
        toast.success(
          `You reached ${squadNameBySlug.get(data.homeSquadSlug) ?? data.homeSquadSlug} — welcome to your new group`,
        );
      }
      window.localStorage.setItem("pomo-home-tier", data.homeSquadSlug);
    } catch {
      // storage unavailable — promotion toast is a nicety, never block the board
    }
  }, [data.homeSquadSlug, squadNameBySlug]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now() + offsetMs), 15000);
    return () => window.clearInterval(id);
  }, [offsetMs]);

  // Your completed-focus total changes server-side when a session finishes.
  useEffect(() => {
    const onCompleted = () => router.refresh();
    window.addEventListener(FOCUS_COMPLETED_EVENT, onCompleted);
    return () => window.removeEventListener(FOCUS_COMPLETED_EVENT, onCompleted);
  }, [router]);

  const now = new Date(nowMs);
  const currentDateKey = todayKey(data.timeZone, now);

  // Midnight rollover: reload so a fresh day's plans are generated.
  useEffect(() => {
    if (currentDateKey !== data.today && refreshedForDate.current !== currentDateKey) {
      refreshedForDate.current = currentDateKey;
      router.refresh();
    }
  }, [currentDateKey, data.today, router]);

  const minuteOfDay = liveMinutesInZone(now, data.timeZone);

  const yourSeconds = useMemo(() => {
    let extra = 0;
    const timer = data.yourTimer;
    if (timer.mode === "focus" && timer.countsToday) {
      if (timer.status === "paused") {
        extra = timer.accumulatedSeconds;
      } else if (timer.status === "running" && timer.startedAt) {
        extra =
          timer.accumulatedSeconds +
          Math.max(0, (nowMs - new Date(timer.startedAt).getTime()) / 1000);
      }
    }
    return Math.min(MAX_BOT_DAY_SECONDS, Math.round(data.yourCompletedSeconds + extra));
  }, [nowMs, data.yourCompletedSeconds, data.yourTimer]);

  const yourViewSeconds =
    view === "today"
      ? yourSeconds
      : view === "week"
        ? data.yourWeekSeconds + (yourSeconds - data.yourTodaySeconds)
        : Math.floor(data.userLifetimeHours * 3600) + (yourSeconds - data.yourCompletedSeconds);

  const rows: LiveRow[] = useMemo(() => {
    const botRows: LiveRow[] = data.entries.map((entry) => {
      const todayElapsed = elapsedSecondsAt(entry.plan, minuteOfDay);
      const seconds =
        view === "today"
          ? todayElapsed
          : view === "week"
            ? entry.profile.weekSeconds - entry.profile.todayLiveSeconds + todayElapsed
            : entry.bot.lifetimeHours * 3600 + todayElapsed;
      return {
        kind: "bot",
        entry,
        seconds,
        status: statusAt(entry.plan, minuteOfDay),
      };
    });
    const youRow: LiveRow = { kind: "you", seconds: yourViewSeconds };
    return [...botRows, youRow].sort((a, b) => {
      if (b.seconds !== a.seconds) {
        return b.seconds - a.seconds;
      }
      const aName = a.kind === "you" ? "You" : a.entry.bot.name;
      const bName = b.kind === "you" ? "You" : b.entry.bot.name;
      return aName.localeCompare(bName);
    });
  }, [data.entries, minuteOfDay, view, yourViewSeconds]);

  const yourRank = rows.findIndex((row) => row.kind === "you") + 1;
  const ahead = yourRank > 1 ? rows[yourRank - 2] : undefined;
  const aheadName = ahead?.kind === "bot" ? ahead.entry.bot.name : null;
  const gapSeconds = ahead ? Math.max(0, ahead.seconds - yourViewSeconds) : 0;
  const behind = rows[yourRank] ?? null;
  const behindName = behind?.kind === "bot" ? behind.entry.bot.name : null;
  const behindGapSeconds = behind ? Math.max(0, yourViewSeconds - behind.seconds) : 0;

  // Overtake moment: celebrate when your rank improves while the page is open.
  useEffect(() => {
    if (prevYourRank.current !== null && yourRank < prevYourRank.current && aheadName) {
      toast.success(`You passed ${aheadName}`);
    }
    prevYourRank.current = yourRank;
  }, [yourRank, aheadName]);

  // Rank deltas vs the previous tick, via the sanctioned
  // adjusting-state-during-render pattern (see React docs).
  const currentRanks = useMemo(() => {
    const map = new Map<string, number>();
    rows.forEach((row, i) => {
      map.set(row.kind === "you" ? "you" : row.entry.bot.slug, i + 1);
    });
    return map;
  }, [rows]);
  if (currentRanks !== prevRanks) {
    const deltas = new Map<string, number>();
    for (const [key, rank] of currentRanks) {
      const prev = prevRanks.get(key);
      if (prev !== undefined && prev !== rank) {
        deltas.set(key, prev - rank);
      }
    }
    setRankDeltas(deltas);
    setPrevRanks(currentRanks);
  }

  const raceEvents = useMemo(
    () =>
      buildRaceEvents(
        data.entries.map((e) => ({ bot: e.bot, plan: e.plan })),
        minuteOfDay,
      ),
    [data.entries, minuteOfDay],
  );

  const yourStatus =
    data.yourTimer.mode === "focus" &&
    data.yourTimer.countsToday &&
    data.yourTimer.status === "running"
      ? { label: "Focusing now", kind: "live" as const }
      : data.yourTimer.status === "paused" && data.yourTimer.countsToday
        ? { label: "Paused", kind: "idle" as const }
        : data.yourSessionCount > 0
          ? {
              label: `${data.yourSessionCount} ${data.yourSessionCount === 1 ? "session" : "sessions"} today`,
              kind: "idle" as const,
            }
          : { label: "Not started yet", kind: "idle" as const };

  const selected = rows.find(
    (row): row is LiveBotRow => row.kind === "bot" && row.entry.bot.slug === selectedSlug,
  );
  const selectedRank = selected ? rows.indexOf(selected) + 1 : 1;

  // Tier championship strip: today's totals per tier (your tier includes you).
  const tierTotals = data.squads
    .map((squad) => ({
      squad,
      seconds:
        data.entries
          .filter((e) => e.bot.squadSlug === squad.slug)
          .reduce((sum, e) => sum + elapsedSecondsAt(e.plan, minuteOfDay), 0) +
        (squad.slug === data.homeSquadSlug ? yourSeconds : 0),
    }))
    .sort((a, b) => b.seconds - a.seconds);

  const summaryLine =
    yourRank === 1 && yourSeconds === 0
      ? "The day is still blank — your first focus session takes the lead."
      : yourRank === 1
        ? "You're leading the board. Hold it."
        : aheadName
          ? `${formatSecondsAsMinutes(gapSeconds)} behind ${aheadName}.`
          : "";

  const displayRows =
    filter === "all"
      ? rows
      : rows.filter((row) =>
          row.kind === "bot" ? row.entry.bot.squadSlug === filter : filter === data.homeSquadSlug,
        );

  // Podium shows the top 3 of the currently displayed (filtered) board; the
  // ranked list below continues from #4 so nobody appears twice.
  const podiumRows = displayRows.slice(0, 3);
  const podiumMaxSeconds =
    view === "today" ? MAX_BOT_DAY_SECONDS : Math.max(60, ...rows.map((r) => r.seconds));
  const podiumItems: PodiumItem[] = podiumRows.map((row, index) => {
    const gapSeconds = Math.max(0, (podiumRows[0]?.seconds ?? 0) - row.seconds);
    if (row.kind === "you") {
      return {
        key: "you",
        rank: index + 1,
        name: "You",
        detail:
          view === "today"
            ? "Your focus today"
            : view === "week"
              ? "Your focus this week"
              : "Your lifetime focus",
        statusLabel: yourStatus.label,
        statusKind: yourStatus.kind,
        color: "var(--signal)",
        isYou: true,
        seconds: row.seconds,
        gapSeconds,
      };
    }
    const todayStatus = botStatusLabel(row.entry.plan, row.status);
    return {
      key: row.entry.bot.slug,
      rank: index + 1,
      name: row.entry.bot.name,
      detail: `${row.entry.bot.subject}${
        row.entry.bot.squadSlug ? ` · ${squadNameBySlug.get(row.entry.bot.squadSlug) ?? ""}` : ""
      }`,
      statusLabel:
        view === "today"
          ? todayStatus.label
          : view === "week"
            ? `${row.entry.profile.streakDays}d streak`
            : `${Math.floor(row.entry.bot.lifetimeHours)}h lifetime`,
      statusKind: view === "today" ? todayStatus.kind : "idle",
      color: row.entry.bot.color,
      slug: row.entry.bot.slug,
      seconds: row.seconds,
      gapSeconds,
      onSelect: () => setSelectedSlug(row.entry.bot.slug),
    };
  });

  return (
    <div className="pb-4">
      <header>
        <p className="micro-label text-signal-strong flex items-center gap-1.5">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          Leaderboard · {formatLongDate(new Date(data.serverNow), data.timeZone)}
        </p>
        <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
          Race the day.
        </h1>
        <p className="text-muted mt-3 max-w-xl text-[13px] leading-relaxed">
          Thirty simulated study partners, one shared day. Ranks move live as blocks finish; the
          board resets at midnight and nobody can pass 12 hours.
        </p>
      </header>

      {raceEvents.length > 0 ? (
        <section
          aria-label="Race events today"
          tabIndex={0}
          className="border-hairline bg-surface mt-3 overflow-x-auto rounded-lg border px-3 py-2"
        >
          <ul className="flex min-w-max items-center gap-5">
            {raceEvents.map((event, i) => (
              <li
                key={`${event.minuteOfDay}-${event.kind}-${i}`}
                className="text-[11px] whitespace-nowrap"
              >
                <span className="tabular text-muted-2 mr-1.5">
                  {formatRaceEventTime(event.minuteOfDay)}
                </span>
                <span className="text-ink-soft">{event.text}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <nav aria-label="Leaderboard sections" className="mt-5 flex gap-1.5">
        <span
          aria-current="page"
          className="bg-ink text-ground rounded-full px-3.5 py-1.5 text-[12px] font-medium"
        >
          Leaderboard
        </span>
        <Link
          href="/leaderboard/groups"
          className="border-hairline bg-surface text-muted hover:text-ink rounded-full border px-3.5 py-1.5 text-[12px] font-medium transition-colors"
        >
          Groups
        </Link>
      </nav>

      <section
        aria-label="Your position"
        className="border-hairline bg-surface mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-lg border px-4 py-3"
      >
        <div className="flex items-baseline gap-2">
          <span className="text-ink font-serif text-[30px] leading-none">#{yourRank}</span>
          <span className="text-muted text-[11px]">of 31</span>
        </div>
        <div>
          <p className="text-ink text-[13px] font-medium">
            {formatSecondsAsMinutes(yourViewSeconds)}{" "}
            {view === "today" ? "today" : view === "week" ? "this week" : "lifetime"}
          </p>
          <p className="text-muted text-[11px]">
            {summaryLine}
            {behindName
              ? ` ${formatSecondsAsMinutes(behindGapSeconds)} ahead of ${behindName}.`
              : ""}
          </p>
        </div>
        <p className="text-muted-2 ml-auto hidden text-[10px] sm:block">
          Tap a rival to see their account
        </p>
      </section>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by squad">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={
              filter === "all"
                ? "bg-ink text-ground rounded-full px-3 py-1.5 text-[11px] font-medium"
                : "border-hairline bg-surface text-muted hover:text-ink rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors"
            }
          >
            Everyone
          </button>
          {data.squads.map((squad) => (
            <button
              key={squad.slug}
              type="button"
              aria-pressed={filter === squad.slug}
              onClick={() => setFilter(squad.slug)}
              className={
                filter === squad.slug
                  ? "bg-ink text-ground rounded-full px-3 py-1.5 text-[11px] font-medium"
                  : "border-hairline bg-surface text-muted hover:text-ink rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors"
              }
            >
              {squad.name}
              {squad.slug === data.homeSquadSlug ? " · you" : ""}
            </button>
          ))}
        </div>
        <div
          className="border-hairline bg-surface flex rounded-full border p-0.5"
          role="group"
          aria-label="Board view"
        >
          {(["today", "week", "lifetime"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={
                view === v
                  ? "bg-ink text-ground rounded-full px-3 py-1 text-[11px] font-medium"
                  : "text-muted hover:text-ink rounded-full px-3 py-1 text-[11px] font-medium transition-colors"
              }
            >
              {v === "today" ? "Today" : v === "week" ? "Week" : "All-time"}
            </button>
          ))}
        </div>
      </div>

      {podiumItems.length > 0 ? (
        <section aria-label="Top 3" className="mt-5">
          <h2 className="micro-label text-muted">
            Top 3 · {filter === "all" ? "Everyone" : (squadNameBySlug.get(filter) ?? "")} —{" "}
            {view === "today" ? "Today" : view === "week" ? "Week" : "All-time"}
          </h2>
          <div className="mt-3">
            <PodiumStrip items={podiumItems} maxSeconds={podiumMaxSeconds} />
          </div>
        </section>
      ) : null}

      <div className="mt-3">
        <section
          aria-label="Today's leaderboard"
          className="border-hairline bg-surface divide-y divide-[var(--hairline)] overflow-hidden rounded-lg border"
        >
          {displayRows
            .slice(3)
            .map((row, index) =>
              row.kind === "you" ? (
                <LeaderboardRow
                  key="you"
                  rank={index + 4}
                  rankDelta={rankDeltas.get("you") ?? null}
                  name="You"
                  detail={
                    view === "today"
                      ? "Your focus today"
                      : view === "week"
                        ? "Your focus this week"
                        : "Your lifetime focus"
                  }
                  color="var(--signal)"
                  seconds={row.seconds}
                  maxSeconds={
                    view === "today"
                      ? MAX_BOT_DAY_SECONDS
                      : Math.max(60, ...rows.map((r) => r.seconds))
                  }
                  statusLabel={yourStatus.label}
                  statusKind={yourStatus.kind}
                  isYou
                />
              ) : (
                <LeaderboardRow
                  key={row.entry.bot.slug}
                  slug={row.entry.bot.slug}
                  rank={index + 4}
                  rankDelta={rankDeltas.get(row.entry.bot.slug) ?? null}
                  blockProgress={blockProgressFor(row.entry.plan, minuteOfDay)}
                  name={row.entry.bot.name}
                  detail={`${row.entry.bot.subject}${
                    row.entry.bot.squadSlug
                      ? ` · ${squadNameBySlug.get(row.entry.bot.squadSlug) ?? ""}`
                      : ""
                  }${
                    view === "today"
                      ? ` · pace ${formatSecondsAsMinutes(row.entry.plan.totalSeconds)}`
                      : ""
                  }${
                    MOOD_CHIP_LABELS[row.entry.plan.mood]
                      ? ` · ${MOOD_CHIP_LABELS[row.entry.plan.mood]}`
                      : ""
                  }`}
                  color={row.entry.bot.color}
                  seconds={row.seconds}
                  maxSeconds={
                    view === "today"
                      ? MAX_BOT_DAY_SECONDS
                      : Math.max(60, ...rows.map((r) => r.seconds))
                  }
                  statusLabel={
                    view === "today"
                      ? botStatusLabel(row.entry.plan, row.status).label
                      : view === "week"
                        ? `${row.entry.profile.streakDays}d streak`
                        : (squadNameBySlug.get(row.entry.bot.squadSlug ?? "") ?? "")
                  }
                  statusKind={
                    view === "today" ? botStatusLabel(row.entry.plan, row.status).kind : "idle"
                  }
                  onSelect={() => setSelectedSlug(row.entry.bot.slug)}
                />
              ),
            )}
        </section>
      </div>

      <section aria-label="Squads" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="micro-label text-signal-strong">Squads</h2>
            <p className="text-muted mt-1.5 text-[12px]">
              Six tier groups of five rivals each, unlocked by lifetime focus hours. Yours is{" "}
              {squadNameBySlug.get(data.homeSquadSlug) ?? "Bronze"}.
            </p>
          </div>
        </div>
        <p className="text-muted-2 mt-2.5 text-[11px]" aria-label="Today's totals by tier">
          Today by tier:{" "}
          {tierTotals
            .map((t) => `${t.squad.name} ${formatSecondsAsMinutes(t.seconds)}`)
            .join(" · ")}
        </p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.squads.map((squad) => {
            const members = data.entries.filter((e) => e.bot.squadSlug === squad.slug);
            const avg7 =
              members.length > 0
                ? Math.round(
                    members.reduce((sum, e) => sum + e.profile.avg7Seconds, 0) / members.length,
                  )
                : 0;
            return (
              <Link
                key={squad.slug}
                href={`/leaderboard/groups/${squad.slug}`}
                className="border-hairline bg-surface hover:border-hairline-strong group block rounded-lg border px-4 py-3 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <span className="text-ink font-serif text-[18px] leading-none">{squad.name}</span>
                  {squad.slug === data.homeSquadSlug ? (
                    <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5 text-[9px] font-semibold tracking-wide uppercase">
                      Your squad
                    </span>
                  ) : null}
                </span>
                <span className="text-muted mt-1 block text-[11px]">{squad.motto}</span>
                <span className="mt-2.5 flex items-center gap-2">
                  <span className="flex -space-x-1.5" aria-hidden="true">
                    {members.map((entry) => (
                      <span key={entry.bot.slug} className="ring-surface rounded-full ring-2">
                        <BotAvatar
                          name={entry.bot.name}
                          color={entry.bot.color}
                          seed={entry.bot.slug}
                          size="sm"
                        />
                      </span>
                    ))}
                  </span>
                  <span className="text-muted tabular text-[11px]">
                    {members.length} rivals · {formatSecondsAsMinutes(avg7)}/day avg ·{" "}
                    {squad.requiredHours}h+ to join
                  </span>
                </span>
                <span className="text-signal-strong mt-2.5 inline-flex items-center gap-1 text-[11px] font-medium">
                  Open {squad.name} group
                  <ArrowRight
                    className="h-3 w-3 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <p className="text-muted-2 mt-4 text-[11px] leading-relaxed">
        Bots are simulated partners generated on this device — no accounts, no network. Your time
        comes from today&apos;s completed focus sessions. Avatars by Lisa Wischofsky (CC BY 4.0),
        generated locally with DiceBear.
      </p>

      <Dialog
        open={selected !== undefined && selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSlug(null);
        }}
      >
        <DialogContent>
          {selected && fullProfile && fullProfile.bot.slug === selected.entry.bot.slug ? (
            <BotProfile
              bot={fullProfile.bot}
              profile={fullProfile.profile}
              todayKey={data.today}
              todaySeconds={elapsedSecondsAt(selected.entry.plan, minuteOfDay)}
              rank={selectedRank}
              plan={fullProfile.plan}
              squadName={
                fullProfile.bot.squadSlug
                  ? (squadNameBySlug.get(fullProfile.bot.squadSlug) ?? null)
                  : null
              }
            />
          ) : selected ? (
            <p className="text-muted py-10 text-center text-[13px]" role="status">
              Loading {selected.entry.bot.name}…
            </p>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
