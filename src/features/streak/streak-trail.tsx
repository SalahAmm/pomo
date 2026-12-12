import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { StreakDay } from "./streak";

const STATUS_LABEL: Record<StreakDay["status"], string> = {
  active: "focused",
  rescued: "rescued",
  missed: "missed",
  pending: "still open",
};

export function StreakTrail({
  days,
  className,
  barClassName,
}: {
  days: StreakDay[];
  className?: string;
  barClassName?: string;
}) {
  return (
    <ol className={cn("grid grid-cols-7 gap-1.5", className)} aria-label="Last seven days">
      {days.map((day, index) => (
        <li key={day.key} className="flex min-w-0 flex-col items-center gap-1.5">
          <span className="text-muted-2 text-[8px] uppercase" aria-hidden="true">
            {formatWeekday(day.key).slice(0, 1)}
          </span>
          <span
            className={cn(
              "h-7 w-full rounded-xs border",
              day.status === "active"
                ? "border-signal bg-signal"
                : day.status === "rescued"
                  ? "border-positive/50 bg-positive-soft"
                  : day.status === "pending"
                    ? "border-signal/40 bg-signal/5"
                    : "border-hairline bg-surface-2",
              barClassName,
            )}
            style={{ animationDelay: `${index * 30}ms` }}
            aria-hidden="true"
          />
          <span className="sr-only">
            {formatWeekday(day.key)} {formatMonthDay(day.key)}: {STATUS_LABEL[day.status]}
          </span>
        </li>
      ))}
    </ol>
  );
}
