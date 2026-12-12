import { TerrainBand } from "@/components/scenes/terrain";
import { formatMonthDay } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import type { PersonalRecords } from "./aggregate";

export function PersonalRecordsPanel({ records }: { records: PersonalRecords }) {
  const longest = records.longestStreak;
  const longestRange =
    longest?.startKey && longest.endKey
      ? longest.startKey === longest.endKey
        ? formatMonthDay(longest.startKey)
        : `${formatMonthDay(longest.startKey)} – ${formatMonthDay(longest.endKey)}`
      : "No streak yet";

  const items = [
    {
      label: "Longest streak",
      value: longest ? `${longest.days}d` : "—",
      note: longestRange,
    },
    {
      label: "Best day",
      value: records.bestDay ? formatMinutes(records.bestDay.focusSeconds / 60) : "—",
      note: records.bestDay ? formatMonthDay(records.bestDay.key) : "No focus yet",
    },
    {
      label: "Best week",
      value: records.bestWeek ? formatMinutes(records.bestWeek.focusSeconds / 60) : "—",
      note: records.bestWeek ? `Week of ${records.bestWeek.label}` : "No focus yet",
    },
    {
      label: "Most pomodoros",
      value: records.mostPomodoros ? String(records.mostPomodoros.completedPomodoros) : "—",
      note: records.mostPomodoros
        ? `${formatMonthDay(records.mostPomodoros.key)} · in one day`
        : "No completed pomodoros",
    },
  ];

  return (
    <div>
      <TerrainBand className="mb-4 h-10" />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-6">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="micro-label text-muted-2">{item.label}</dt>
            <dd className="text-ink mt-2 font-serif text-[clamp(1.5rem,3vw,2rem)] leading-none tracking-[-0.03em]">
              {item.value}
            </dd>
            <dd className="text-muted mt-2 text-[10px] leading-relaxed">{item.note}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
