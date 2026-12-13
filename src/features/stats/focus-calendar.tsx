"use client";

import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Project, StatsPeriod, Task } from "@/lib/domain";
import type { FocusSession } from "@/lib/domain";
import {
  addDaysToKey,
  eachDayKey,
  endOfMonthKey,
  formatDateKeyLong,
  formatMonthDay,
  formatMonthKey,
  hourInTimeZone,
  startOfMonthKey,
  startOfWeekKey,
  toDateKey,
} from "@/lib/dates";
import { formatClock, formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DaySessions } from "./day-sessions";
import type { StatsSessionRow } from "./compute";
import type { DayStat } from "./aggregate";
import {
  addMonthsKey,
  bucketForDay,
  buildMonthGrid,
  buildQuarterWeeks,
  buildYearMonths,
  monthTotalSeconds,
  quarterOfKey,
  sumRange,
  type FocusBucket,
} from "./heatmap";

const WEEKDAY_SHORT_MON_FIRST = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEKDAY_SHORT_SUN_FIRST = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAY_LETTERS_MON_FIRST = ["M", "T", "W", "T", "F", "S", "S"];

const BUCKET_BG = [0, 16, 38, 64, 90] as const;

function bucketStyle(bucket: FocusBucket): string {
  return `color-mix(in srgb, var(--signal) ${BUCKET_BG[bucket]}%, transparent)`;
}

type CalendarMode = "day" | "week" | "month";

export function FocusCalendar({
  days,
  today,
  weekStartsOn,
  dailyGoalMinutes,
  timeZone,
  sessions,
  tasks,
  projects,
  period,
  selectedKey,
  onSelectDay,
  onSelectWeek,
  onSelectMonth,
  className,
}: {
  days: DayStat[];
  today: string;
  weekStartsOn: 0 | 1;
  dailyGoalMinutes: number;
  timeZone: string;
  sessions: FocusSession[];
  tasks: Task[];
  projects: Project[];
  period: StatsPeriod;
  selectedKey: string;
  onSelectDay: (dateKey: string) => void;
  onSelectWeek: (weekStartKey: string) => void;
  onSelectMonth: (monthStartKey: string) => void;
  className?: string;
}) {
  const [mode, setMode] = useState<CalendarMode>(
    period === "week" ? "week" : period === "month" ? "month" : "day",
  );
  const [viewMonthKey, setViewMonthKey] = useState(() => startOfMonthKey(selectedKey));
  const [viewQuarter, setViewQuarter] = useState(() => quarterOfKey(selectedKey));
  const [viewYear, setViewYear] = useState(() => Number(selectedKey.slice(0, 4)));

  const byKey = useMemo(() => new Map(days.map((d) => [d.key, d.focusSeconds])), [days]);
  const currentMonth = startOfMonthKey(today);
  const currentQuarter = quarterOfKey(today);
  const currentYear = Number(today.slice(0, 4));

  // Keep the browsed month/quarter/year aligned when the selection changes
  // externally (URL, period controls, back/forward). Adjusting state during
  // render is the React-sanctioned pattern for tracking previous props.
  const [prevSelectedKey, setPrevSelectedKey] = useState(selectedKey);
  if (selectedKey !== prevSelectedKey) {
    setPrevSelectedKey(selectedKey);
    setViewMonthKey(startOfMonthKey(selectedKey));
    setViewQuarter(quarterOfKey(selectedKey));
    setViewYear(Number(selectedKey.slice(0, 4)));
  }

  const selectedWeekStart = startOfWeekKey(selectedKey, weekStartsOn);
  const selectedMonthStart = startOfMonthKey(selectedKey);

  const weekdayLabels = weekStartsOn === 1 ? WEEKDAY_SHORT_MON_FIRST : WEEKDAY_SHORT_SUN_FIRST;

  return (
    <section
      aria-label="Focus calendar"
      className={cn("border-hairline bg-surface rounded-xl border p-5", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="border-hairline bg-ground/60 inline-flex rounded-full border p-0.5"
          role="group"
          aria-label="Calendar mode"
        >
          {(["day", "week", "month"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={
                mode === m
                  ? "bg-signal text-signal-on rounded-full px-3.5 py-1.5 text-[12px] font-medium"
                  : "text-muted hover:text-ink rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-colors"
              }
            >
              {m === "day" ? "Day" : m === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
        <p className="text-muted text-[11px]">Tap a day, week, or month to open it below</p>
      </div>

      {mode === "day" ? (
        <DayView
          monthKey={viewMonthKey}
          weekStartsOn={weekStartsOn}
          today={today}
          byKey={byKey}
          dailyGoalMinutes={dailyGoalMinutes}
          selectedKey={selectedKey}
          canPrev
          canNext={viewMonthKey < currentMonth}
          onPrev={() => setViewMonthKey(addMonthsKey(viewMonthKey, -1))}
          onNext={() => setViewMonthKey(addMonthsKey(viewMonthKey, 1))}
          onSelectDay={(key) => {
            setViewMonthKey(startOfMonthKey(key));
            onSelectDay(key);
          }}
          weekdayLabels={weekdayLabels}
        />
      ) : null}

      {mode === "week" ? (
        <WeekView
          year={viewQuarter.year}
          quarter={viewQuarter.quarter}
          weekStartsOn={weekStartsOn}
          today={today}
          byKey={byKey}
          dailyGoalMinutes={dailyGoalMinutes}
          selectedWeekStart={selectedWeekStart}
          canPrev
          canNext={
            viewQuarter.year < currentQuarter.year ||
            (viewQuarter.year === currentQuarter.year &&
              viewQuarter.quarter < currentQuarter.quarter)
          }
          onPrev={() =>
            setViewQuarter((q) =>
              q.quarter === 1
                ? { year: q.year - 1, quarter: 4 }
                : { year: q.year, quarter: q.quarter - 1 },
            )
          }
          onNext={() =>
            setViewQuarter((q) =>
              q.quarter === 4
                ? { year: q.year + 1, quarter: 1 }
                : { year: q.year, quarter: q.quarter + 1 },
            )
          }
          onSelectWeek={onSelectWeek}
        />
      ) : null}

      {mode === "month" ? (
        <MonthView
          year={viewYear}
          today={today}
          byKey={byKey}
          dailyGoalMinutes={dailyGoalMinutes}
          selectedMonthStart={selectedMonthStart}
          canPrev
          canNext={viewYear < currentYear}
          onPrev={() => setViewYear((y) => y - 1)}
          onNext={() => setViewYear((y) => y + 1)}
          onSelectMonth={onSelectMonth}
        />
      ) : null}

      <div className="border-hairline mt-5 border-t pt-4">
        {mode === "day" ? (
          <DayDetail
            dateKey={selectedKey}
            sessions={sessions}
            tasks={tasks}
            projects={projects}
            timeZone={timeZone}
            seconds={byKey.get(selectedKey) ?? 0}
          />
        ) : mode === "week" ? (
          <WeekDetail
            weekStartKey={selectedWeekStart}
            weekStartsOn={weekStartsOn}
            byKey={byKey}
            today={today}
          />
        ) : (
          <MonthDetail monthKey={selectedMonthStart} byKey={byKey} today={today} />
        )}
      </div>
    </section>
  );
}

function NavHeader({
  title,
  canPrev,
  canNext,
  onPrev,
  onNext,
  prevLabel,
  nextLabel,
}: {
  title: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  prevLabel: string;
  nextLabel: string;
}) {
  const btn =
    "text-muted hover:text-ink hover:bg-surface-2 inline-flex h-7 w-7 items-center justify-center rounded-full transition-colors disabled:pointer-events-none disabled:opacity-30";
  return (
    <div className="mt-4 flex items-center gap-2">
      <button
        type="button"
        className={btn}
        onClick={onPrev}
        disabled={!canPrev}
        aria-label={prevLabel}
      >
        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <h3 className="text-ink min-w-24 text-center text-[15px] font-medium">{title}</h3>
      <button
        type="button"
        className={btn}
        onClick={onNext}
        disabled={!canNext}
        aria-label={nextLabel}
      >
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function DayView({
  monthKey,
  weekStartsOn,
  today,
  byKey,
  dailyGoalMinutes,
  selectedKey,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelectDay,
  weekdayLabels,
}: {
  monthKey: string;
  weekStartsOn: 0 | 1;
  today: string;
  byKey: ReadonlyMap<string, number>;
  dailyGoalMinutes: number;
  selectedKey: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectDay: (dateKey: string) => void;
  weekdayLabels: string[];
}) {
  const weeks = buildMonthGrid(monthKey, weekStartsOn, today, byKey, dailyGoalMinutes);
  const total = monthTotalSeconds(byKey, monthKey);
  const monthNumber = Number(monthKey.slice(5, 7));
  const monthShort = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ][monthNumber - 1];

  return (
    <div>
      <NavHeader
        title={formatMonthKey(monthKey.slice(0, 7))}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel="Previous month"
        nextLabel="Next month"
      />
      <div
        className="mt-3 grid grid-cols-7 gap-1"
        role="group"
        aria-label={`${formatMonthKey(monthKey.slice(0, 7))} days`}
      >
        {weekdayLabels.map((label) => (
          <span
            key={label}
            className="text-muted-2 pb-1 text-center text-[10px]"
            aria-hidden="true"
          >
            {label}
          </span>
        ))}
        {weeks.flat().map((cell) => {
          const selected = cell.key === selectedKey;
          const label = `${formatDateKeyLong(cell.key)}: ${
            cell.seconds > 0 ? `${formatMinutes(cell.seconds / 60)} focus` : "no focus"
          }${cell.isToday ? ", today" : ""}`;
          return (
            <button
              key={cell.key}
              type="button"
              disabled={cell.isFuture}
              aria-pressed={selected}
              aria-current={cell.isToday ? "date" : undefined}
              aria-label={label}
              onClick={() => onSelectDay(cell.key)}
              className={cn(
                "tabular flex aspect-square items-center justify-center rounded-md text-[12px] transition-colors",
                cell.bucket === 0 && !selected && "bg-surface-2/50",
                cell.inMonth ? "text-ink" : "text-muted-2",
                cell.bucket >= 3 && !selected && "text-signal-on",
                cell.isFuture && "cursor-default opacity-40",
                cell.isToday && !selected && "ring-signal-strong ring-2 ring-inset",
                selected && "font-semibold",
              )}
              style={
                selected
                  ? { backgroundColor: "var(--ink)", color: "var(--ground)" }
                  : cell.bucket > 0
                    ? { backgroundColor: bucketStyle(cell.bucket) }
                    : undefined
              }
            >
              {cell.dayOfMonth}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-muted flex items-center gap-1.5 text-[9px]" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((b) => (
            <span key={b} className="inline-flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-[3px] border border-[var(--hairline)]"
                style={{
                  backgroundColor: b === 0 ? "var(--surface-2)" : bucketStyle(b as FocusBucket),
                }}
              />
              {["0", "<½", "½+", "1×", "1.5×"][b]}
            </span>
          ))}
          <span className="ml-1">of daily goal</span>
        </p>
        <p className="tabular text-muted text-[11px]">
          {monthShort}: {formatMinutes(total / 60)}
        </p>
      </div>
      <span className="sr-only">
        Intensity compares each day with your daily goal of {formatMinutes(dailyGoalMinutes)}.
      </span>
    </div>
  );
}

function WeekView({
  year,
  quarter,
  weekStartsOn,
  today,
  byKey,
  dailyGoalMinutes,
  selectedWeekStart,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelectWeek,
}: {
  year: number;
  quarter: number;
  weekStartsOn: 0 | 1;
  today: string;
  byKey: ReadonlyMap<string, number>;
  dailyGoalMinutes: number;
  selectedWeekStart: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectWeek: (weekStartKey: string) => void;
}) {
  const weeks = buildQuarterWeeks(year, quarter, weekStartsOn, today, byKey, dailyGoalMinutes);
  const quarterTotal = weeks.reduce((sum, w) => sum + w.totalSeconds, 0);
  return (
    <div>
      <NavHeader
        title={`${year} Q${quarter}`}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel="Previous quarter"
        nextLabel="Next quarter"
      />
      <div
        className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5"
        role="group"
        aria-label={`Weeks in ${year} quarter ${quarter}`}
      >
        {weeks.map((week) => {
          const selected = week.startKey === selectedWeekStart;
          return (
            <button
              key={week.startKey}
              type="button"
              aria-pressed={selected}
              aria-label={`${formatMonthDay(week.startKey)} ~: ${
                week.totalSeconds > 0
                  ? `${formatMinutes(week.totalSeconds / 60)} focus`
                  : "no focus"
              }`}
              onClick={() => onSelectWeek(week.startKey)}
              className={cn(
                "rounded-md px-2 py-2.5 text-left transition-colors",
                week.bucket === 0 && !selected && "bg-surface-2/50",
                week.isCurrent && !selected && "ring-signal-strong ring-2 ring-inset",
              )}
              style={
                selected
                  ? { backgroundColor: "var(--ink)", color: "var(--ground)" }
                  : week.bucket > 0
                    ? { backgroundColor: bucketStyle(week.bucket) }
                    : undefined
              }
            >
              <span
                className={cn(
                  "tabular block text-[11px]",
                  selected ? "text-ground" : week.bucket >= 3 ? "text-signal-on" : "text-ink",
                )}
              >
                {formatMonthDay(week.startKey)} ~
              </span>
              <span
                className={cn(
                  "tabular mt-0.5 block text-[10px]",
                  selected
                    ? "text-ground/80"
                    : week.bucket >= 3
                      ? "text-signal-on/90"
                      : "text-muted",
                )}
              >
                {week.totalSeconds > 0 ? formatClock(week.totalSeconds) : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="tabular text-muted mt-3 text-right text-[11px]">
        Q{quarter} total: {formatMinutes(quarterTotal / 60)}
      </p>
    </div>
  );
}

function MonthView({
  year,
  today,
  byKey,
  dailyGoalMinutes,
  selectedMonthStart,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onSelectMonth,
}: {
  year: number;
  today: string;
  byKey: ReadonlyMap<string, number>;
  dailyGoalMinutes: number;
  selectedMonthStart: string;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onSelectMonth: (monthStartKey: string) => void;
}) {
  const months = buildYearMonths(year, today, byKey, dailyGoalMinutes);
  const yearTotal = months.reduce((sum, m) => sum + m.totalSeconds, 0);
  return (
    <div>
      <NavHeader
        title={`${year}`}
        canPrev={canPrev}
        canNext={canNext}
        onPrev={onPrev}
        onNext={onNext}
        prevLabel="Previous year"
        nextLabel="Next year"
      />
      <div
        className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-4"
        role="group"
        aria-label={`Months in ${year}`}
      >
        {months.map((month) => {
          const selected = month.monthKey === selectedMonthStart;
          return (
            <button
              key={month.monthKey}
              type="button"
              disabled={month.isFutureMonth}
              aria-pressed={selected}
              aria-label={`${formatMonthKey(month.monthKey.slice(0, 7))}: ${
                month.totalSeconds > 0
                  ? `${formatMinutes(month.totalSeconds / 60)} focus`
                  : "no focus"
              }${month.isCurrentMonth ? ", current month" : ""}`}
              onClick={() => onSelectMonth(month.monthKey)}
              className={cn(
                "rounded-md px-2 py-3 text-left transition-colors",
                month.bucket === 0 && !selected && "bg-surface-2/50",
                month.isCurrentMonth && !selected && "ring-signal-strong ring-2 ring-inset",
                month.isFutureMonth && "cursor-default opacity-40",
              )}
              style={
                selected
                  ? { backgroundColor: "var(--ink)", color: "var(--ground)" }
                  : month.bucket > 0
                    ? { backgroundColor: bucketStyle(month.bucket) }
                    : undefined
              }
            >
              <span
                className={cn(
                  "block text-[12px] font-medium",
                  selected ? "text-ground" : month.bucket >= 3 ? "text-signal-on" : "text-ink",
                )}
              >
                {month.label}
              </span>
              <span
                className={cn(
                  "tabular mt-0.5 block text-[10px]",
                  selected
                    ? "text-ground/80"
                    : month.bucket >= 3
                      ? "text-signal-on/90"
                      : "text-muted",
                )}
              >
                {month.totalSeconds > 0 ? formatMinutes(month.totalSeconds / 60) : "—"}
              </span>
            </button>
          );
        })}
      </div>
      <p className="tabular text-muted mt-3 text-right text-[11px]">
        {year} total: {formatMinutes(yearTotal / 60)}
      </p>
    </div>
  );
}

function DayDetail({
  dateKey,
  sessions,
  tasks,
  projects,
  timeZone,
  seconds,
}: {
  dateKey: string;
  sessions: FocusSession[];
  tasks: Task[];
  projects: Project[];
  timeZone: string;
  seconds: number;
}) {
  const rows = useMemo<StatsSessionRow[]>(() => {
    const taskById = new Map(tasks.map((t) => [t.id, t]));
    const projectById = new Map(projects.map((p) => [p.id, p]));
    return sessions
      .filter((s) => toDateKey(new Date(s.startedAt), timeZone) === dateKey)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .map((s) => ({
        id: s.id,
        startedAt: s.startedAt,
        actualSeconds: s.actualSeconds,
        plannedSeconds: s.plannedSeconds,
        status: s.status,
        taskTitle: s.taskId ? (taskById.get(s.taskId)?.title ?? null) : null,
        projectName: s.projectId ? (projectById.get(s.projectId)?.name ?? null) : null,
        projectColor: s.projectId ? (projectById.get(s.projectId)?.color ?? null) : null,
      }));
  }, [sessions, tasks, projects, timeZone, dateKey]);

  const hours = useMemo(() => {
    const buckets = new Array<number>(24).fill(0);
    for (const row of rows) {
      const hour = hourInTimeZone(new Date(row.startedAt), timeZone);
      buckets[hour] = (buckets[hour] ?? 0) + row.actualSeconds;
    }
    return buckets;
  }, [rows, timeZone]);

  const maxHour = Math.max(900, ...hours);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-ink text-[15px] font-medium">{formatDateKeyLong(dateKey)}</h3>
        <p className="tabular text-muted text-[12px]">{formatMinutes(seconds / 60)} focus</p>
      </div>
      {rows.length > 0 ? (
        <div className="mt-4" aria-hidden="true">
          <div className="flex h-16 items-end gap-[3px]">
            {hours.map((sec, hour) => (
              <div
                key={hour}
                className="flex-1 rounded-t-[2px]"
                style={{
                  height: `${sec > 0 ? Math.max(8, Math.round((sec / maxHour) * 100)) : 4}%`,
                  backgroundColor:
                    sec > 0 ? bucketStyle(bucketForDay(sec, 45)) : "var(--surface-3)",
                }}
              />
            ))}
          </div>
          <div className="text-muted-2 tabular mt-1 flex justify-between text-[9px]">
            <span>00</span>
            <span>06</span>
            <span>12</span>
            <span>18</span>
            <span>24</span>
          </div>
        </div>
      ) : null}
      <DaySessions sessions={rows} timeZone={timeZone} className="mt-4" />
    </div>
  );
}

function WeekDetail({
  weekStartKey,
  weekStartsOn,
  byKey,
  today,
}: {
  weekStartKey: string;
  weekStartsOn: 0 | 1;
  byKey: ReadonlyMap<string, number>;
  today: string;
}) {
  const weekKeys = eachDayKey(weekStartKey, addDaysToKey(weekStartKey, 6));
  const total = sumRange(byKey, weekStartKey, addDaysToKey(weekStartKey, 6));
  const maxDay = Math.max(3600, ...weekKeys.map((k) => byKey.get(k) ?? 0));
  const bestKey = weekKeys.reduce(
    (best, key) => ((byKey.get(key) ?? 0) > (byKey.get(best) ?? 0) ? key : best),
    weekKeys[0]!,
  );
  const letters =
    weekStartsOn === 1 ? WEEKDAY_LETTERS_MON_FIRST : ["S", "M", "T", "W", "T", "F", "S"];

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-ink text-[15px] font-medium">
          {formatMonthDay(weekStartKey)} ~ {formatMonthDay(addDaysToKey(weekStartKey, 6))}
        </h3>
        <p className="tabular text-muted text-[12px]">{formatMinutes(total / 60)} focus</p>
      </div>
      {total > 0 ? (
        <>
          <div className="mt-4 flex h-20 items-end gap-1.5" aria-hidden="true">
            {weekKeys.map((key) => {
              const sec = byKey.get(key) ?? 0;
              return (
                <div key={key} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-[3px]"
                    style={{
                      height: `${sec > 0 ? Math.max(10, Math.round((sec / maxDay) * 64)) : 3}px`,
                      backgroundColor:
                        sec > 0 ? bucketStyle(bucketForDay(sec, 120)) : "var(--surface-3)",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1 flex gap-1.5" aria-hidden="true">
            {weekKeys.map((key, i) => (
              <span key={key} className="text-muted-2 flex-1 text-center text-[9px]">
                {letters[i]}
              </span>
            ))}
          </div>
          <p className="sr-only">
            Best day {formatDateKeyLong(bestKey)} with{" "}
            {formatMinutes((byKey.get(bestKey) ?? 0) / 60)}.{today >= weekStartKey ? "" : ""}
          </p>
          <p className="text-muted mt-3 text-[11px]">
            Best day: {formatMonthDay(bestKey)} · {formatMinutes((byKey.get(bestKey) ?? 0) / 60)}
          </p>
        </>
      ) : (
        <p className="text-muted px-2 py-8 text-center text-[12px]">No study logs this week.</p>
      )}
    </div>
  );
}

function MonthDetail({
  monthKey,
  byKey,
  today,
}: {
  monthKey: string;
  byKey: ReadonlyMap<string, number>;
  today: string;
}) {
  const monthStart = startOfMonthKey(monthKey);
  const monthEnd = endOfMonthKey(monthStart);
  const keys = eachDayKey(monthStart, monthEnd);
  const total = sumRange(byKey, monthStart, monthEnd);
  const activeDays = keys.filter((k) => (byKey.get(k) ?? 0) > 0).length;
  const elapsedDays = keys.filter((k) => k <= today).length;
  const bestKey = keys.reduce(
    (best, key) => ((byKey.get(key) ?? 0) > (byKey.get(best) ?? 0) ? key : best),
    monthStart,
  );
  const maxDay = Math.max(3600, ...keys.map((k) => byKey.get(k) ?? 0));

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-ink text-[15px] font-medium">{formatMonthKey(monthKey.slice(0, 7))}</h3>
        <p className="tabular text-muted text-[12px]">{formatMinutes(total / 60)} focus</p>
      </div>
      {total > 0 ? (
        <>
          <div className="mt-4 flex h-20 items-end gap-[3px]" aria-hidden="true">
            {keys.map((key) => {
              const sec = byKey.get(key) ?? 0;
              return (
                <div
                  key={key}
                  className="min-w-0 flex-1 rounded-t-[2px]"
                  style={{
                    height: `${sec > 0 ? Math.max(10, Math.round((sec / maxDay) * 64)) : 3}px`,
                    backgroundColor:
                      sec > 0 ? bucketStyle(bucketForDay(sec, 120)) : "var(--surface-3)",
                    opacity: key > today ? 0.35 : 1,
                  }}
                />
              );
            })}
          </div>
          <p className="text-muted mt-3 text-[11px]">
            {activeDays} active days · daily average{" "}
            {formatMinutes(total / 60 / Math.max(1, elapsedDays))} · best {formatMonthDay(bestKey)}{" "}
            ({formatMinutes((byKey.get(bestKey) ?? 0) / 60)})
          </p>
        </>
      ) : (
        <p className="text-muted px-2 py-8 text-center text-[12px]">No study logs this month.</p>
      )}
    </div>
  );
}
