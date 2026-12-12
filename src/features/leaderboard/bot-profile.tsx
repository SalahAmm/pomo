import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Bot } from "@/lib/domain";
import { formatMonthDay } from "@/lib/dates";
import { formatMinutes, formatPercent, formatSecondsAsMinutes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toggleFriendAction } from "./actions";
import { ARCHETYPE_LABELS } from "./bots";
import { BotAvatar } from "./leaderboard-row";
import type { BotProfileSummary, DayPlan } from "./types";

const MOOD_LABELS: Record<string, string> = {
  rest: "Rest day",
  slump: "Slump",
  surge: "Exam surge",
  cram: "Cram day",
};

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="border-hairline bg-surface-2/60 rounded-md border px-3 py-2.5">
      <p className="text-muted text-[10px] tracking-wide uppercase">{label}</p>
      <p className="text-ink mt-1 text-[15px] font-medium">{value}</p>
      {hint ? <p className="text-muted mt-0.5 text-[10px]">{hint}</p> : null}
    </div>
  );
}

export function BotProfile({
  bot,
  profile,
  todayKey,
  todaySeconds,
  rank,
  plan,
  squadName,
}: {
  bot: Bot;
  profile: BotProfileSummary;
  todayKey: string;
  todaySeconds: number;
  rank: number;
  plan?: DayPlan;
  squadName?: string | null;
}) {
  const router = useRouter();
  const [friendPending, startFriendTransition] = useTransition();
  function toggleFriend() {
    startFriendTransition(async () => {
      const result = await toggleFriendAction(bot.slug);
      if (result.ok) {
        toast.success(
          result.data.isFriend
            ? `${bot.name} is now your friend`
            : `${bot.name} removed from friends`,
        );
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  const last14 = profile.last14.map((day) =>
    day.dateKey === todayKey ? { ...day, totalSeconds: todaySeconds } : day,
  );
  const maxSeconds = Math.max(60, ...last14.map((d) => d.totalSeconds));

  return (
    <div>
      <DialogHeader>
        <div className="flex items-center gap-3">
          <BotAvatar name={bot.name} color={bot.color} seed={bot.slug} size="lg" />
          <div className="min-w-0">
            <DialogTitle>{bot.name}</DialogTitle>
            <DialogDescription className="mt-1">
              {bot.subject} · {ARCHETYPE_LABELS[bot.personality.archetype]} · Rank #{rank} today
              {squadName ? ` · ${squadName}` : ""}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <p className="text-ink-soft text-[13px] leading-relaxed">{bot.trait}</p>

      <div className="mt-3">
        <Button
          variant="secondary"
          size="sm"
          onClick={toggleFriend}
          disabled={friendPending}
          aria-pressed={profile.isFriend}
        >
          {profile.isFriend ? "✓ Friends — tap to remove" : "Add friend"}
        </Button>
      </div>

      <div className="border-hairline bg-surface-2/60 mt-4 rounded-md border px-3 py-2.5">
        <p className="text-muted text-[10px] tracking-wide uppercase">Today&apos;s plan</p>
        {plan ? (
          <p className="text-ink mt-1 text-[12.5px] leading-relaxed">
            Target {formatSecondsAsMinutes(plan.targetSeconds)} · {plan.sessionCount}{" "}
            {plan.sessionCount === 1 ? "block" : "blocks"} · currently at{" "}
            {formatSecondsAsMinutes(todaySeconds)}
          </p>
        ) : null}
        <ul className="mt-1.5 space-y-0.5">
          {profile.goalsTop.map((goal) => (
            <li key={goal} className="text-ink-soft text-[12px]">
              — {goal}
            </li>
          ))}
        </ul>
        {profile.familiarityWithUser > 0 ? (
          <p className="text-muted mt-2 text-[11px]">
            Knows you from {profile.familiarityWithUser}{" "}
            {profile.familiarityWithUser === 1 ? "exchange" : "exchanges"}
            {profile.affinityToUser >= 15
              ? " — thinks well of you."
              : profile.affinityToUser <= -10
                ? " — treats you as a rival."
                : "."}
          </p>
        ) : null}
      </div>

      {profile.memoriesTop.length > 0 ? (
        <>
          <h3 className="micro-label text-muted mt-6">Remembers</h3>
          <ul className="mt-2 space-y-1">
            {profile.memoriesTop.map((memory) => (
              <li key={memory} className="text-ink-soft text-[12px] leading-relaxed">
                — {memory}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat
          label="Lifetime"
          value={formatMinutes(bot.lifetimeHours * 60)}
          hint={squadName ?? undefined}
        />
        <Stat label="Today so far" value={formatSecondsAsMinutes(todaySeconds)} />
        <Stat
          label="7-day average"
          value={formatSecondsAsMinutes(profile.avg7Seconds)}
          hint="completed days"
        />
        <Stat
          label="30-day average"
          value={formatSecondsAsMinutes(profile.avg30Seconds)}
          hint={`usual day ≈ ${formatMinutes(bot.personality.baseMeanMinutes)}`}
        />
        <Stat
          label="Best day"
          value={formatSecondsAsMinutes(profile.bestDaySeconds)}
          hint={profile.bestDayKey ? formatMonthDay(profile.bestDayKey) : undefined}
        />
        <Stat
          label="Streak"
          value={`${profile.streakDays} ${profile.streakDays === 1 ? "day" : "days"}`}
          hint={`≥ ${formatSecondsAsMinutes(profile.countedThresholdSeconds)} counts`}
        />
        <Stat
          label="Consistency"
          value={formatPercent(profile.consistencyRate)}
          hint="last 30 days"
        />
      </div>

      <h3 className="micro-label text-muted mt-6">Last 14 days</h3>
      <div className="mt-2 flex h-24 items-end gap-1" aria-hidden="true">
        {last14.map((day) => (
          <div
            key={day.dateKey}
            className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1"
            title={`${formatMonthDay(day.dateKey)}: ${formatSecondsAsMinutes(day.totalSeconds)}`}
          >
            <div
              className="w-full rounded-t-[2px]"
              style={{
                height: `${Math.max(4, Math.round((day.totalSeconds / maxSeconds) * 72))}px`,
                backgroundColor: day.dateKey === todayKey ? "var(--signal)" : bot.color,
                opacity: day.totalSeconds === 0 ? 0.25 : 1,
              }}
            />
          </div>
        ))}
      </div>
      <ul className="sr-only">
        {last14.map((day) => (
          <li key={day.dateKey}>
            {formatMonthDay(day.dateKey)}: {formatSecondsAsMinutes(day.totalSeconds)}
            {day.rank ? `, rank ${day.rank}` : ""}
          </li>
        ))}
      </ul>
      <div className="text-muted-2 mt-1 flex justify-between text-[9px]">
        <span>{last14[0] ? formatMonthDay(last14[0].dateKey) : ""}</span>
        <span>
          {last14[last14.length - 1] ? formatMonthDay(last14[last14.length - 1].dateKey) : ""}
        </span>
      </div>

      {profile.recent.length > 0 ? (
        <>
          <h3 className="micro-label text-muted mt-6">Recent days</h3>
          <ul className="mt-2 divide-y divide-[var(--hairline)]">
            {profile.recent.map((day) => (
              <li key={day.dateKey} className="flex items-center gap-3 py-1.5 text-[12px]">
                <span className="text-ink-soft w-16 shrink-0">{formatMonthDay(day.dateKey)}</span>
                <span className="tabular text-ink">{formatSecondsAsMinutes(day.totalSeconds)}</span>
                {MOOD_LABELS[day.mood] ? (
                  <span className="text-muted text-[11px]">{MOOD_LABELS[day.mood]}</span>
                ) : null}
                {day.rank ? (
                  <span className="text-muted ml-auto text-[11px]">#{day.rank}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="text-muted mt-5 text-[11px] leading-relaxed">
        Simulated study partner · typical day {formatMinutes(bot.personality.baseMeanMinutes)} ·
        total in last 90 days {formatSecondsAsMinutes(profile.total90Seconds)}
      </p>
    </div>
  );
}
