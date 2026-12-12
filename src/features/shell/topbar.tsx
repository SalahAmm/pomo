"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus, Search, Timer } from "lucide-react";
import { CountUp } from "@/components/motion/count-up";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import type { StreakSummary } from "@/features/streak/streak";
import { useTaskEditor } from "@/features/tasks/task-editor-provider";
import { TimerChip } from "@/features/timer/timer-chip";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";

const TITLES: Record<string, string> = {
  "/": "Today",
  "/tasks": "Tasks",
  "/focus": "Focus",
  "/leaderboard": "Leaderboard",
  "/stats": "Stats",
  "/settings": "Settings",
};

export function TopBar({ streak }: { streak: StreakSummary }) {
  const pathname = usePathname();
  const title = pathname.startsWith("/leaderboard") ? "Leaderboard" : (TITLES[pathname] ?? "Pomo");
  const { openCreate } = useTaskEditor();

  function openCommand() {
    window.dispatchEvent(new CustomEvent("pomo:open-command"));
  }

  return (
    <header className="border-hairline bg-ground/85 sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b px-4 backdrop-blur-md sm:px-6 lg:px-10">
      <div className="flex min-w-0 items-center gap-2.5">
        <Link href="/" className="flex items-center lg:hidden" aria-label="Pomo home">
          <span className="bg-signal text-signal-on grid h-6 w-6 place-items-center rounded-xs">
            <Timer className="h-3.5 w-3.5" />
          </span>
        </Link>
        <div className="min-w-0">
          <p className="micro-label text-muted hidden sm:block">Workspace</p>
          <h2 className="text-ink truncate text-[15px] leading-tight font-medium">{title}</h2>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2">
        <TimerChip />
        <Link
          href="/stats#streak"
          aria-label={`${streak.current}d streak`}
          className="border-hairline bg-surface text-muted hover:border-hairline-strong hover:text-ink hidden h-8 items-center gap-1.5 rounded-sm border px-2.5 text-[11px] transition-colors md:inline-flex"
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              streak.todayStatus === "active"
                ? "bg-signal"
                : streak.todayStatus === "at-risk"
                  ? "bg-signal animate-pulse-soft"
                  : "bg-muted-2",
            )}
            aria-hidden="true"
          />
          <span className="tabular font-medium">
            <CountUp value={streak.current} />d
          </span>{" "}
          <span className="text-muted-2">streak</span>
        </Link>
        <button
          type="button"
          onClick={openCommand}
          className="border-hairline bg-surface text-muted hover:border-hairline-strong hover:text-ink hidden h-8 items-center gap-2 rounded-sm border px-2.5 text-[12px] transition-colors sm:inline-flex"
        >
          <Search className="h-3.5 w-3.5" />
          <span>Search</span>
          <Kbd>⌘K</Kbd>
        </button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={openCommand}
          className="sm:hidden"
          aria-label="Search"
        >
          <Search className="h-4 w-4" />
        </Button>
        <Button
          variant="primary"
          size="sm"
          onClick={() => openCreate()}
          className="hidden sm:inline-flex"
        >
          <Plus className="h-3.5 w-3.5" />
          New task
        </Button>
        <Button
          variant="primary"
          size="icon-sm"
          onClick={() => openCreate()}
          className="sm:hidden"
          aria-label="New task"
        >
          <Plus className="h-4 w-4" />
        </Button>
        <ThemeToggle />
      </div>
    </header>
  );
}
