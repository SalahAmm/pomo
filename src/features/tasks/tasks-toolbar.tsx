"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { TaskView } from "@/lib/domain";
import { cn } from "@/lib/utils";

const TABS: { view: TaskView; label: string }[] = [
  { view: "today", label: "Today" },
  { view: "upcoming", label: "Upcoming" },
  { view: "all", label: "All" },
  { view: "completed", label: "Completed" },
];

export interface TasksToolbarProps {
  view: TaskView;
  search: string;
  projectParam: string | null;
  projectName: string | null;
  projectColor: string | null;
  counts: {
    today: number;
    upcoming: number;
    all: number;
    completed: number;
  };
  projects: { id: string; name: string; color: string }[];
  projectCounts: Record<string, number>;
  inboxCount: number;
}

function buildHref(view: TaskView, projectParam: string | null, search: string): string {
  const params = new URLSearchParams();
  if (view !== "all") {
    params.set("view", view);
  }
  if (projectParam) {
    params.set("project", projectParam);
  }
  if (search) {
    params.set("q", search);
  }
  const query = params.toString();
  return query ? `/tasks?${query}` : "/tasks";
}

export function TasksToolbar({
  view,
  search,
  projectParam,
  projectName,
  projectColor,
  counts,
  projects,
  projectCounts,
  inboxCount,
}: TasksToolbarProps) {
  const router = useRouter();
  const [confirmClearProject, setConfirmClearProject] = useState(false);
  const countFor: Record<TaskView, number> = {
    today: counts.today,
    upcoming: counts.upcoming,
    all: counts.all,
    completed: counts.completed,
  };

  return (
    <div>
      <div className="border-hairline flex flex-col gap-3 border-b pb-3 lg:flex-row lg:items-center lg:justify-between">
        <nav className="flex flex-wrap items-center gap-1" aria-label="Task views">
          {TABS.map((tab) => {
            const active = view === tab.view;
            return (
              <Link
                key={tab.view}
                href={buildHref(tab.view, projectParam, search)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-sm px-2.5 text-[12px] font-medium transition-colors",
                  active ? "bg-ink text-ground" : "text-muted hover:bg-surface-2 hover:text-ink",
                )}
              >
                {tab.label}
                <span
                  className={cn("tabular text-[10px]", active ? "text-ground/70" : "text-muted-2")}
                >
                  {countFor[tab.view]}
                </span>
              </Link>
            );
          })}
        </nav>

        <form action="/tasks" method="get" className="flex items-center gap-2" role="search">
          {view !== "all" ? <input type="hidden" name="view" value={view} /> : null}
          {projectParam ? <input type="hidden" name="project" value={projectParam} /> : null}
          <div className="relative min-w-0 flex-1 sm:w-64">
            <Search className="text-muted pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2" />
            <input
              type="search"
              name="q"
              defaultValue={search}
              placeholder="Search tasks"
              aria-label="Search tasks"
              className="border-hairline bg-surface text-ink placeholder:text-muted-2 focus:border-hairline-strong h-8 w-full rounded-sm border pr-2.5 pl-8 text-[12px] transition-colors outline-none"
            />
          </div>
          <Button type="submit" variant="secondary" size="sm">
            Search
          </Button>
          {search ? (
            <Link
              href={buildHref(view, projectParam, "")}
              className="text-muted hover:text-ink text-[11px] transition-colors"
            >
              Clear
            </Link>
          ) : null}
        </form>
      </div>

      <nav
        aria-label="Projects"
        className="mt-3 flex gap-1.5 overflow-x-auto pb-1 whitespace-nowrap lg:hidden"
      >
        <ProjectChip href={buildHref(view, null, search)} active={!projectParam} label="All" />
        <ProjectChip
          href={buildHref(view, "inbox", search)}
          active={projectParam === "inbox"}
          label="Inbox"
          count={inboxCount}
        />
        {projects.map((project) => (
          <ProjectChip
            key={project.id}
            href={buildHref(view, project.id, search)}
            active={projectParam === project.id}
            label={project.name}
            color={project.color}
            count={projectCounts[project.id] ?? 0}
          />
        ))}
      </nav>

      {projectParam ? (
        <div className="mt-3 flex items-center gap-2 text-[12px]">
          <span
            className="h-2 w-2 rounded-full"
            style={{ backgroundColor: projectColor ?? "#6E6E68" }}
          />
          <span className="text-ink font-medium">{projectName ?? "Inbox"}</span>
          <span className="text-muted">project filter</span>
          <button
            type="button"
            onClick={() => setConfirmClearProject(true)}
            className="text-signal-ink ml-1 text-[11px] underline underline-offset-2"
          >
            Clear
          </button>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmClearProject}
        onOpenChange={setConfirmClearProject}
        title="Clear the project filter?"
        description={`Show tasks from all projects instead of only ${projectName ?? "this project"}. Nothing is deleted.`}
        confirmLabel="Clear filter"
        onConfirm={() => {
          setConfirmClearProject(false);
          router.push(buildHref(view, null, search));
        }}
      />
    </div>
  );
}

function ProjectChip({
  href,
  active,
  label,
  color,
  count,
}: {
  href: string;
  active: boolean;
  label: string;
  color?: string;
  count?: number;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-colors",
        active
          ? "border-ink bg-ink text-ground"
          : "border-hairline bg-surface text-muted hover:text-ink",
      )}
    >
      {color ? (
        <span
          aria-hidden="true"
          className="h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
      ) : null}
      {label}
      {count !== undefined && count > 0 ? (
        <span className={cn("tabular text-[10px]", active ? "text-ground/70" : "text-muted-2")}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}
