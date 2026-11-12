import { Clock3 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { formatTime } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatsSessionRow } from "./service";

const STATUS_LABEL: Record<StatsSessionRow["status"], string> = {
  completed: "Completed",
  abandoned: "Abandoned",
  skipped: "Skipped",
};

export function DaySessions({
  sessions,
  timeZone,
  className,
}: {
  sessions: StatsSessionRow[];
  timeZone: string;
  className?: string;
}) {
  if (sessions.length === 0) {
    return (
      <EmptyState
        title="No focus sessions logged."
        description="Sessions appear here with their time, task, project, and how they ended."
        className={className}
      />
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-3">
        <p className="micro-label text-muted-2">Session log</p>
        <p className="text-muted text-[10px]">
          {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
        </p>
      </div>
      <ol className="divide-hairline mt-3 divide-y">
        {sessions.map((session) => (
          <li key={session.id} className="flex items-start gap-3 py-3">
            <span className="text-muted-2 tabular mt-0.5 w-10 shrink-0 text-[10px]">
              {formatTime(new Date(session.startedAt), timeZone)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="text-ink block truncate text-[12px] font-medium">
                {session.taskTitle ?? "Free focus"}
              </span>
              <span className="text-muted mt-0.5 flex items-center gap-1.5 text-[10px]">
                {session.projectColor ? (
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: session.projectColor }}
                    aria-hidden="true"
                  />
                ) : null}
                {session.projectName ?? "No project"}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span className="text-ink tabular block text-[11px]">
                {formatMinutes(session.actualSeconds / 60)}
              </span>
              <span
                className={cn(
                  "mt-0.5 inline-flex items-center gap-1 text-[9px]",
                  session.status === "completed"
                    ? "text-positive"
                    : session.status === "abandoned"
                      ? "text-warning"
                      : "text-muted-2",
                )}
              >
                <Clock3 className="h-2.5 w-2.5" aria-hidden="true" />
                {STATUS_LABEL[session.status]}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
