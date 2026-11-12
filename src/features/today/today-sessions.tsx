import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatTime } from "@/lib/dates";
import { formatMinutes } from "@/lib/format";
import type { SessionStatus } from "@/lib/domain";
import type { TodayData } from "./service";

const statusMeta: Record<
  SessionStatus,
  { label: string; variant: "positive" | "warning" | "outline" }
> = {
  completed: { label: "Completed", variant: "positive" },
  abandoned: { label: "Abandoned", variant: "warning" },
  skipped: { label: "Skipped", variant: "outline" },
};

export function TodaySessions({
  sessions,
  timeZone,
}: {
  sessions: TodayData["sessions"];
  timeZone: string;
}) {
  return (
    <section className="border-hairline bg-surface rounded-lg border">
      <div className="border-hairline flex items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <p className="micro-label text-muted">Sessions</p>
          <h2 className="text-ink mt-1.5 text-[15px] font-medium">Today’s log</h2>
        </div>
        <Link
          href="/focus"
          className="text-muted hover:text-ink inline-flex items-center gap-1 text-[11px] transition-colors"
        >
          Focus
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </div>

      {sessions.length === 0 ? (
        <div className="px-5 py-8">
          <p className="text-muted text-[13px]">No sessions yet today.</p>
          <p className="text-muted-2 mt-1 text-[11px] leading-relaxed">
            Start a focus block and every finished session lands here.
          </p>
        </div>
      ) : (
        <ol className="divide-hairline/80 divide-y">
          {sessions.map((session) => {
            const meta = statusMeta[session.status];
            return (
              <li key={session.id} className="flex items-center gap-3 px-5 py-3">
                <span className="tabular text-muted w-10 shrink-0 text-[11px]">
                  {formatTime(new Date(session.startedAt), timeZone)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-ink truncate text-[12.5px]">{session.taskTitle}</p>
                  {session.projectName ? (
                    <p className="text-muted truncate text-[10px]">{session.projectName}</p>
                  ) : null}
                </div>
                <span className="tabular text-ink-soft shrink-0 text-[11px]">
                  {formatMinutes(session.actualSeconds / 60)}
                </span>
                <Badge variant={meta.variant} className="shrink-0">
                  {meta.label}
                </Badge>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
