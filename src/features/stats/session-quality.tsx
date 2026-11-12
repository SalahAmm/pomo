import type { StatsSummary } from "./aggregate";
import { formatMinutes, formatPercent } from "@/lib/format";

export function SessionQuality({ summary }: { summary: StatsSummary }) {
  const total = summary.totalSessions;
  const completionRate = total > 0 ? summary.completedSessions / total : 0;
  const segments = [
    {
      key: "completed",
      label: "Completed",
      value: summary.completedSessions,
      className: "bg-signal",
    },
    {
      key: "abandoned",
      label: "Abandoned",
      value: summary.abandonedSessions,
      className: "bg-signal/45",
    },
    {
      key: "skipped",
      label: "Skipped",
      value: summary.skippedSessions,
      className: "bg-hairline-strong",
    },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="micro-label text-muted-2">Completion rate</p>
          <p className="text-ink mt-1.5 font-serif text-[clamp(2rem,4vw,2.8rem)] leading-none tracking-[-0.04em]">
            {formatPercent(completionRate)}
          </p>
        </div>
        <p className="text-muted max-w-[190px] text-right text-[10px] leading-relaxed">
          {total > 0
            ? `${summary.completedSessions} of ${total} focus sessions finished`
            : "No focus sessions in this range yet."}
        </p>
      </div>

      <div
        className="bg-surface-3 mt-5 flex h-2 overflow-hidden rounded-full"
        role="img"
        aria-label={
          total > 0
            ? segments.map((segment) => `${segment.label}: ${segment.value}`).join(". ")
            : "No focus sessions"
        }
      >
        {segments.map((segment, index) =>
          segment.value > 0 ? (
            <span
              key={segment.key}
              className={`${segment.className} animate-fade-in`}
              style={{
                width: `${(segment.value / total) * 100}%`,
                animationDelay: `${index * 40}ms`,
              }}
            />
          ) : null,
        )}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3">
        {segments.map((segment) => (
          <div key={segment.key}>
            <dt className="text-muted-2 flex items-center gap-1.5 text-[9px] uppercase">
              <span
                className={`h-1.5 w-1.5 rounded-full ${segment.className}`}
                aria-hidden="true"
              />
              {segment.label}
            </dt>
            <dd className="text-ink tabular mt-1.5 text-[13px]">{segment.value}</dd>
          </div>
        ))}
      </dl>

      <p className="border-hairline text-muted mt-5 border-t pt-4 text-[10px]">
        Average session · {formatMinutes(summary.averageSessionSeconds / 60)}
      </p>
    </div>
  );
}
