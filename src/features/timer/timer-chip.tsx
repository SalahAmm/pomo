"use client";

import Link from "next/link";
import { MODE_LABELS } from "@/lib/domain";
import { formatClock } from "@/lib/format";
import { cn } from "@/lib/utils";
import { remainingSeconds, overrunSeconds } from "./state-machine";
import { useTimerStore } from "./store";

export function TimerChip() {
  const machine = useTimerStore((state) => state.machine);
  const now = useTimerStore((state) => state.now);
  const remaining = remainingSeconds(machine, now);
  const overrun = overrunSeconds(machine, now);
  const running = machine.status === "running";
  const finished = machine.status === "finished";

  const clock = finished ? `+${formatClock(overrun)}` : formatClock(remaining);

  return (
    <Link
      href="/focus"
      className="border-hairline bg-surface hover:border-hairline-strong inline-flex h-8 items-center gap-2 rounded-full border px-2.5 text-[12px] transition-colors sm:px-3"
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          running ? "animate-pulse-soft bg-signal" : finished ? "bg-positive" : "bg-muted-2",
        )}
      />
      <span className="sr-only">Timer </span>
      <span className="text-muted hidden sm:inline">{MODE_LABELS[machine.mode]} </span>
      <span className="tabular text-ink font-medium">{clock}</span>
    </Link>
  );
}
