import { formatMonthDay, formatMonthKey, formatWeekday } from "@/lib/dates";
import { formatMinutes, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { focusHeatLevel, type StreakHistory, type StreakHistoryDay } from "./streak";

const HEAT_CLASSES = [
  "bg-surface-3",
  "bg-signal/40",
  "bg-signal/60",
  "bg-signal/80",
  "bg-signal-strong",
] as const;

function groupMonths(history: StreakHistory) {
  const groups: { key: string; label: string; weeks: StreakHistory["weeks"] }[] = [];
  for (const week of history.weeks) {
    const key = week.key.slice(0, 7);
    const last = groups.at(-1);
    if (last?.key === key) {
      last.weeks.push(week);
      continue;
    }
    const [month = "", year = ""] = formatMonthKey(key).split(" ");
    const showYear = groups.length === 0 || month === "January";
    groups.push({
      key,
      label: showYear ? `${month.slice(0, 3)} ’${year.slice(2)}` : month.slice(0, 3),
      weeks: [week],
    });
  }
  return groups;
}

function legendTitles(goalMinutes: number): string[] {
  if (goalMinutes > 0) {
    return [
      "No completed focus",
      "Under 50% of daily goal",
      "50–99% of daily goal",
      "100–149% of daily goal",
      "150%+ of daily goal",
    ];
  }
  return [
    "No completed focus",
    "Under 30 minutes",
    "30m–1h 29m",
    "1h 30m–2h 59m",
    "3 hours or more",
  ];
}

function dayTitle(day: StreakHistoryDay, goalMinutes: number): string {
  const date = `${formatMonthDay(day.key)}, ${day.key.slice(0, 4)}`;
  if (day.isFuture) {
    return `${date} · Upcoming`;
  }
  if (day.focusSeconds <= 0) {
    return day.rescuedDay ? `${date} · Rescued day` : `${date} · No completed focus`;
  }
  const pieces = [
    date,
    formatMinutes(day.focusSeconds / 60),
    `${day.completedPomodoros} ${day.completedPomodoros === 1 ? "pomodoro" : "pomodoros"}`,
  ];
  if (goalMinutes > 0) {
    pieces.push(`${formatPercent(day.focusSeconds / (goalMinutes * 60))} of daily goal`);
  }
  return pieces.join(" · ");
}

export function StreakHistory({
  history,
  dailyGoalMinutes,
  className,
}: {
  history: StreakHistory;
  dailyGoalMinutes: number;
  className?: string;
}) {
  const groups = groupMonths(history);
  const weekdayLabels = history.weeks[0]?.days.map((day) => formatWeekday(day.key)) ?? [];
  const legend = legendTitles(dailyGoalMinutes);

  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro-label text-muted-2">Last 52 weeks</p>
          <p className="text-ink mt-1.5 font-serif text-[26px] leading-none tracking-[-0.03em]">
            Streak history
          </p>
        </div>
        <p className="text-muted text-[11px]">
          {history.activeDays} active {history.activeDays === 1 ? "day" : "days"} ·{" "}
          {formatMonthDay(history.startKey)} ’{history.startKey.slice(2, 4)} –{" "}
          {formatMonthDay(history.endKey)} ’{history.endKey.slice(2, 4)}
        </p>
      </div>

      <div className="mt-4 w-fit max-w-full">
        <div
          className="no-scrollbar overflow-x-auto pb-1"
          tabIndex={0}
          role="region"
          aria-label="Focus heatmap. Scroll horizontally to see the full year."
        >
          <div className="min-w-max">
            <div className="flex items-start gap-2">
              <div className="text-muted-2 w-3 shrink-0 text-[8px] leading-none" aria-hidden="true">
                <div className="h-4" />
                <div className="grid gap-[3px]">
                  {weekdayLabels.map((label, index) => (
                    <span key={`${label}-${index}`} className="flex h-2.5 items-center">
                      {label.slice(0, 1)}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex" aria-hidden="true">
                {groups.map((group) => (
                  <div key={group.key} className="mr-2 last:mr-0">
                    <div className="text-muted-2 flex h-4 items-start text-[9px] leading-none">
                      <span className="whitespace-nowrap">{group.label}</span>
                    </div>
                    <div className="flex gap-[3px]">
                      {group.weeks.map((week) => (
                        <div
                          key={week.key}
                          className="grid gap-[3px]"
                          style={{ gridTemplateRows: "repeat(7, 0.625rem)" }}
                        >
                          {week.days.map((day) => {
                            const level = focusHeatLevel(day.focusSeconds, dailyGoalMinutes);
                            const heatClass = HEAT_CLASSES[day.active && level === 0 ? 1 : level];
                            return (
                              <span
                                key={day.key}
                                title={dayTitle(day, dailyGoalMinutes)}
                                className={cn(
                                  "h-2.5 w-2.5 rounded-[2px] transition-colors",
                                  day.isFuture
                                    ? "bg-transparent"
                                    : day.rescuedDay && level === 0
                                      ? "bg-positive-soft ring-positive/40 ring-1"
                                      : heatClass,
                                  day.isToday &&
                                    "ring-ink/60 ring-offset-surface ring-1 ring-offset-1",
                                  !day.isFuture && "hover:ring-ink/40 hover:ring-1",
                                )}
                              />
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div
          className="text-muted-2 mt-3 flex items-center justify-end gap-1.5 text-[9px]"
          aria-hidden="true"
        >
          <span>Less</span>
          {legend.map((title, index) => (
            <span
              key={title}
              title={title}
              className={cn("h-2.5 w-2.5 rounded-[2px]", HEAT_CLASSES[index])}
            />
          ))}
          <span>More</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>
          Completed focus by day for the last 52 weeks, ending {formatMonthDay(history.endKey)}.
        </caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            {weekdayLabels.map((label, index) => (
              <th key={`${label}-${index}`} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {history.weeks.map((week) => (
            <tr key={week.key}>
              <th scope="row">{formatMonthDay(week.key)}</th>
              {week.days.map((day) => (
                <td key={day.key}>
                  {day.isFuture
                    ? "Future"
                    : day.focusSeconds > 0
                      ? `${formatMinutes(day.focusSeconds / 60)}, ${day.completedPomodoros} ${
                          day.completedPomodoros === 1 ? "pomodoro" : "pomodoros"
                        }`
                      : day.active
                        ? "Completed focus"
                        : day.rescuedDay
                          ? "Rescued day"
                          : "No completed focus"}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
