"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { joinGroupAction } from "./actions";
import { formatLongDate, todayKey } from "@/lib/dates";
import { formatSecondsAsMinutes } from "@/lib/format";
import { FOCUS_COMPLETED_EVENT } from "@/features/streak/moment-event";
import { BotProfile } from "./bot-profile";
import { LeagueTable } from "./league-table";
import { BotAvatar, LeaderboardRow, PodiumStrip, type PodiumItem } from "./leaderboard-row";
import {
  MAX_BOT_DAY_SECONDS,
  elapsedSecondsAt,
  formatMinuteOfDay,
  liveMinutesInZone,
  statusAt,
} from "./simulate";
import type { GroupData, LeaderboardEntry } from "./types";

export function GroupShell({ data }: { data: GroupData }) {
  const router = useRouter();
  const [serverNowMs] = useState(() => new Date(data.serverNow).getTime());
  const [offsetMs] = useState(() => serverNowMs - Date.now());
  const [nowMs, setNowMs] = useState(() => serverNowMs);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [view, setView] = useState<"today" | "week" | "lifetime">("today");
  const [joinPending, startJoinTransition] = useTransition();
  function joinThisGroup() {
    startJoinTransition(async () => {
      const result = await joinGroupAction(data.squad.slug);
      if (result.ok) {
        toast.success(`You joined ${data.squad.name}`);
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }
  const refreshedForDate = useRef<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now() + offsetMs), 15000);
    return () => window.clearInterval(id);
  }, [offsetMs]);

  useEffect(() => {
    const onCompleted = () => router.refresh();
    window.addEventListener(FOCUS_COMPLETED_EVENT, onCompleted);
    return () => window.removeEventListener(FOCUS_COMPLETED_EVENT, onCompleted);
  }, [router]);

  const currentDateKey = todayKey(data.timeZone, new Date(nowMs));
  useEffect(() => {
    if (currentDateKey !== data.today && refreshedForDate.current !== currentDateKey) {
      refreshedForDate.current = currentDateKey;
      router.refresh();
    }
  }, [currentDateKey, data.today, router]);

  const minuteOfDay = liveMinutesInZone(new Date(nowMs), data.timeZone);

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

  interface Row {
    entry: LeaderboardEntry | null;
    seconds: number;
  }
  const yourViewSeconds =
    view === "today"
      ? yourSeconds
      : view === "week"
        ? data.yourWeekSeconds + (yourSeconds - data.yourTodaySeconds)
        : Math.floor(data.userLifetimeHours * 3600) + (yourSeconds - data.yourCompletedSeconds);

  const rows: Row[] = useMemo(() => {
    const botRows: Row[] = data.entries.map((entry) => {
      const todayElapsed = elapsedSecondsAt(entry.plan, minuteOfDay);
      const seconds =
        view === "today"
          ? todayElapsed
          : view === "week"
            ? entry.profile.weekSeconds - entry.profile.todayLiveSeconds + todayElapsed
            : entry.bot.lifetimeHours * 3600 + todayElapsed;
      return { entry, seconds };
    });
    const all = data.isHomeSquad
      ? [...botRows, { entry: null, seconds: yourViewSeconds }]
      : botRows;
    return all.sort((a, b) => b.seconds - a.seconds);
  }, [data.entries, data.isHomeSquad, minuteOfDay, view, yourViewSeconds]);

  const yourStatus =
    data.yourTimer.mode === "focus" &&
    data.yourTimer.countsToday &&
    data.yourTimer.status === "running"
      ? { label: "Focusing now", kind: "live" as const }
      : data.yourSessionCount > 0
        ? {
            label: `${data.yourSessionCount} ${data.yourSessionCount === 1 ? "session" : "sessions"} today`,
            kind: "idle" as const,
          }
        : { label: "Not started yet", kind: "idle" as const };

  // Podium shows the top 3 of this squad's board in the selected view; the
  // ranked list below continues from #4 so nobody appears twice.
  const podiumRows = rows.slice(0, 3);
  const podiumMaxSeconds =
    view === "today" ? MAX_BOT_DAY_SECONDS : Math.max(60, ...rows.map((r) => r.seconds));
  const podiumItems: PodiumItem[] = podiumRows.map((row, index) => {
    const gapSeconds = Math.max(0, (podiumRows[0]?.seconds ?? 0) - row.seconds);
    if (row.entry === null) {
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
    return {
      key: row.entry.bot.slug,
      rank: index + 1,
      name: row.entry.bot.name,
      detail: row.entry.bot.subject,
      statusLabel:
        view === "today"
          ? statusLabelFor(row.entry, minuteOfDay)
          : view === "week"
            ? `${row.entry.profile.streakDays}d streak`
            : `${Math.floor(row.entry.bot.lifetimeHours)}h lifetime`,
      statusKind: view === "today" ? statusKindFor(row.entry, minuteOfDay) : "idle",
      color: row.entry.bot.color,
      slug: row.entry.bot.slug,
      seconds: row.seconds,
      gapSeconds,
      onSelect: () => setSelectedSlug(row.entry!.bot.slug),
    };
  });

  const selected = data.entries.find((e) => e.bot.slug === selectedSlug) ?? null;
  const selectedSeconds = selected ? elapsedSecondsAt(selected.plan, minuteOfDay) : 0;
  const selectedRank = selected
    ? rows
        .filter((r) => r.entry !== null)
        .findIndex((r) => r.entry?.bot.slug === selected.bot.slug) + 1
    : 1;

  return (
    <div className="pb-4">
      <Link
        href="/leaderboard"
        className="text-muted hover:text-ink inline-flex items-center gap-1.5 text-[12px] transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All leaderboards
      </Link>

      <header className="mt-4">
        <p className="micro-label text-signal-strong">
          Squad · {formatLongDate(new Date(data.serverNow), data.timeZone)}
          {data.isHomeSquad ? " · your squad" : ""}
        </p>
        <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.2rem,5vw,3.4rem)] leading-[0.95] tracking-[-0.03em]">
          {data.squad.name}
        </h1>
        <p className="text-muted mt-2 max-w-xl text-[13px] leading-relaxed">{data.squad.motto}</p>
        <p className="text-ink-soft mt-1.5 text-[12px]">
          Requires {data.squad.requiredHours}h lifetime focus · You have{" "}
          {Math.floor(data.userLifetimeHours)}h
          {!data.isUnlocked
            ? ` — ${Math.ceil(data.squad.requiredHours - data.userLifetimeHours)}h to go`
            : ""}
        </p>
        <div
          className="border-hairline bg-surface mt-3 inline-flex rounded-full border p-0.5"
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
        {!data.isHomeSquad && data.isUnlocked ? (
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={joinThisGroup}
            disabled={joinPending}
          >
            Join {data.squad.name}
          </Button>
        ) : null}
        <div className="mt-3 flex items-center gap-2" aria-label="Squad members">
          {data.entries.map((entry) => (
            <BotAvatar
              key={entry.bot.slug}
              name={entry.bot.name}
              color={entry.bot.color}
              seed={entry.bot.slug}
              size="sm"
            />
          ))}
          {data.isHomeSquad ? (
            <span
              aria-hidden="true"
              className="bg-signal-strong text-signal-on inline-flex h-7 w-7 items-center justify-center rounded-full text-[9px] font-semibold"
            >
              You
            </span>
          ) : null}
          <span className="text-muted ml-1 text-[11px]">
            {data.entries.length} rivals{data.isHomeSquad ? " + you" : ""}
          </span>
        </div>
      </header>

      {data.league.slug === data.squad.slug ? (
        <div className="mt-6">
          <LeagueTable league={data.league} onSelectBot={setSelectedSlug} />
        </div>
      ) : null}

      <div className="mt-6">
        <div className="space-y-4">
          <div>
            <h2 className="micro-label text-muted">
              {data.squad.name} leaderboard ·{" "}
              {view === "today" ? "Today" : view === "week" ? "Week" : "All-time"}
            </h2>
            {podiumItems.length > 0 ? (
              <div className="mt-3">
                <PodiumStrip items={podiumItems} maxSeconds={podiumMaxSeconds} />
              </div>
            ) : null}
          </div>

          <section
            aria-label={`${data.squad.name} leaderboard today`}
            className="border-hairline bg-surface divide-y divide-[var(--hairline)] overflow-hidden rounded-lg border"
          >
            {rows
              .slice(3)
              .map((row, index) =>
                row.entry === null ? (
                  <LeaderboardRow
                    key="you"
                    rank={index + 4}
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
                    name={row.entry.bot.name}
                    detail={`${row.entry.bot.subject}${
                      MOOD_CHIP_LABELS[row.entry.plan.mood]
                        ? ` · ${MOOD_CHIP_LABELS[row.entry.plan.mood]}`
                        : ""
                    }`}
                    blockProgress={blockProgressFor(row.entry.plan, minuteOfDay)}
                    color={row.entry.bot.color}
                    seconds={row.seconds}
                    maxSeconds={
                      view === "today"
                        ? MAX_BOT_DAY_SECONDS
                        : Math.max(60, ...rows.map((r) => r.seconds))
                    }
                    statusLabel={
                      view === "today"
                        ? statusLabelFor(row.entry, minuteOfDay)
                        : view === "week"
                          ? `${row.entry.profile.streakDays}d streak`
                          : `${Math.floor(row.entry.bot.lifetimeHours)}h lifetime`
                    }
                    statusKind={view === "today" ? statusKindFor(row.entry, minuteOfDay) : "idle"}
                    onSelect={() => setSelectedSlug(row.entry!.bot.slug)}
                  />
                ),
              )}
          </section>

          <section aria-label={`${data.squad.name} members`}>
            <h2 className="micro-label text-muted">Members</h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {data.entries.map((entry) => (
                <button
                  key={entry.bot.slug}
                  type="button"
                  onClick={() => setSelectedSlug(entry.bot.slug)}
                  className="border-hairline bg-surface hover:border-hairline-strong flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors"
                >
                  <BotAvatar name={entry.bot.name} color={entry.bot.color} seed={entry.bot.slug} />
                  <span className="min-w-0">
                    <span className="text-ink block truncate text-[13px] font-medium">
                      {entry.bot.name}
                    </span>
                    <span className="text-muted block truncate text-[11px]">
                      {entry.bot.subject}
                    </span>
                    <span className="text-muted mt-0.5 block text-[11px]">
                      {formatSecondsAsMinutes(entry.profile.avg7Seconds)}/day ·{" "}
                      {entry.profile.streakDays}d streak · {Math.floor(entry.bot.lifetimeHours)}h
                      lifetime
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedSlug(null);
        }}
      >
        <DialogContent>
          {selected ? (
            <BotProfile
              bot={selected.bot}
              profile={selected.profile}
              todayKey={data.today}
              todaySeconds={selectedSeconds}
              rank={selectedRank}
              plan={selected.plan}
              squadName={data.squad.name}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const MOOD_CHIP_LABELS: Record<string, string> = {
  surge: "Exam surge",
  slump: "Slump",
  cram: "Cramming",
};

function blockProgressFor(plan: LeaderboardEntry["plan"], minuteOfDay: number): number | null {
  for (const block of plan.blocks) {
    if (minuteOfDay >= block.startMinute && minuteOfDay < block.endMinute) {
      return (minuteOfDay - block.startMinute) / (block.endMinute - block.startMinute);
    }
  }
  return null;
}

function statusKindFor(entry: LeaderboardEntry, minuteOfDay: number): "live" | "break" | "idle" {
  const status = statusAt(entry.plan, minuteOfDay);
  return status.kind === "focusing" ? "live" : status.kind === "break" ? "break" : "idle";
}

function statusLabelFor(entry: LeaderboardEntry, minuteOfDay: number): string {
  const status = statusAt(entry.plan, minuteOfDay);
  switch (status.kind) {
    case "rest-day":
      return entry.plan.mood === "rest" ? "Rest day" : "No study today";
    case "before":
      return `Starts ${formatMinuteOfDay(status.nextStartMinute)}`;
    case "focusing":
      return `Focusing · ends ${formatMinuteOfDay(status.endsAtMinute)}`;
    case "break":
      return `Break · next ${formatMinuteOfDay(status.nextStartMinute)}`;
    case "done":
      return "Done for today";
  }
}
