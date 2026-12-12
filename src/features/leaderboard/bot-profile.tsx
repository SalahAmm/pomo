import type { Bot } from "@/lib/domain";
import { formatMonthDay } from "@/lib/dates";
import { formatMinutes, formatPercent, formatSecondsAsMinutes } from "@/lib/format";
import { DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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

      {profile.insights.length > 0 ? (
        <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label="Insights">
          {profile.insights.map((insight) => (
            <li
              key={insight}
              className="bg-surface-2 text-ink-soft rounded-full px-2.5 py-1 text-[11px] font-medium"
            >
              {insight}
            </li>
          ))}
        </ul>
      ) : null}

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
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat
          label="Lifetime"
          value={formatMinutes(bot.lifetimeHours * 60 + todaySeconds / 60)}
          hint={squadName ?? undefined}
        />
        <Stat label="Today so far" value={formatSecondsAsMinutes(todaySeconds)} />
        <Stat
          label="Daily average"
          value={formatSecondsAsMinutes(profile.avg90Seconds)}
          hint={`${profile.daysRecorded} days recorded · usual ≈ ${formatMinutes(bot.personality.baseMeanMinutes)}`}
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
          hint={`last ${Math.min(30, profile.daysRecorded)} days`}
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
        Day {profile.daysRecorded + 1} with the board · typical day{" "}
        {formatMinutes(bot.personality.baseMeanMinutes)} · total recorded{" "}
        {formatSecondsAsMinutes(profile.total90Seconds)}
      </p>
    </div>
  );
}
