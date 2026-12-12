"use client";

import { useTransition } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import {
  Archive,
  BarChart3,
  CheckSquare,
  Inbox,
  MoreHorizontal,
  Settings,
  Sun,
  Timer,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SQUAD_DEFINITIONS } from "@/features/leaderboard/bots";
import { EmberCharacter } from "@/components/scenes/ember-character";
import { TerrainBand } from "@/components/scenes/terrain";
import { streakMilestoneProgress } from "@/features/streak/streak";
import { archiveProjectAction } from "@/features/tasks/actions";
import { TimerDock } from "@/features/timer/timer-dock";
import type { Project } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { ShellData } from "./data";
import { ProjectDialog } from "./project-dialog";

const NAV = [
  { href: "/", label: "Today", icon: Sun },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/focus", label: "Focus", icon: Timer },
  { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
  { href: "/leaderboard/groups", label: "Groups", icon: Users },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/") {
    return pathname === "/";
  }
  if (href === "/leaderboard" && pathname.startsWith("/leaderboard/groups")) {
    return false;
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ data }: { data: ShellData }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeProject = searchParams.get("project");
  const milestone = streakMilestoneProgress(data.streak.current);
  const navItems = data.settings.leaderboardEnabled
    ? NAV
    : NAV.filter((item) => item.href !== "/leaderboard" && item.href !== "/leaderboard/groups");

  return (
    <aside className="border-hairline bg-ground sticky top-0 hidden h-dvh shrink-0 flex-col border-r px-3.5 py-5 lg:flex [@media(max-height:900px)]:py-3">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 px-1">
        <EmberCharacter mood="idle" className="h-9 w-9 shrink-0" />
        <span className="text-ink font-serif text-[27px] leading-none tracking-[-0.02em]">
          Pomo
        </span>
      </Link>
      <p className="micro-label text-muted mt-2.5 shrink-0 px-1 [@media(max-height:900px)]:hidden">
        One focus a day.
      </p>

      <nav
        className="mt-7 shrink-0 space-y-0.5 [@media(max-height:900px)]:mt-4"
        aria-label="Primary"
      >
        {navItems.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group before:bg-signal relative flex h-9 items-center gap-2.5 rounded-sm px-2.5 text-[13px] font-medium transition-colors before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:origin-center before:scale-y-0 before:rounded-full before:transition-transform before:duration-200 before:content-[''] [@media(max-height:900px)]:h-8",
                active
                  ? "bg-surface-2 text-ink before:scale-y-100"
                  : "text-muted hover:bg-surface-2/60 hover:text-ink",
              )}
            >
              <Icon
                className={cn(
                  "h-4 w-4",
                  active ? "text-signal" : "text-muted-2 group-hover:text-ink-soft",
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <Link
        href="/stats#streak"
        className="border-hairline bg-surface hover:border-signal/30 mt-5 block shrink-0 rounded-md border p-3 transition-colors [@media(max-height:900px)]:mt-3"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="micro-label text-muted">Streak</span>
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              data.streak.todayStatus === "active"
                ? "bg-signal"
                : data.streak.todayStatus === "at-risk"
                  ? "bg-signal animate-pulse-soft"
                  : "bg-muted-2",
            )}
            aria-hidden="true"
          />
        </div>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-ink font-serif text-[28px] leading-none tracking-[-0.03em]">
            {data.streak.current}
          </span>
          <span className="text-muted text-[10px]">
            {data.streak.current === 1 ? "day" : "days"}
          </span>
        </div>
        <p className="text-muted-2 mt-1 text-[10px] leading-relaxed [@media(max-height:900px)]:hidden">
          {data.streak.todayStatus === "active"
            ? "Today is counted."
            : data.streak.todayStatus === "at-risk"
              ? "One focus today keeps it alive."
              : "Start with one focus block."}
        </p>
        <div className="bg-surface-3 mt-2.5 h-1 overflow-hidden rounded-full [@media(max-height:900px)]:hidden">
          <span
            className="bg-signal block h-full rounded-full"
            style={{ width: `${Math.round(milestone.progress * 100)}%` }}
          />
        </div>
        <p className="text-muted-2 mt-1.5 text-[10px] leading-relaxed [@media(max-height:900px)]:hidden">
          {milestone.next
            ? `${milestone.next - data.streak.current} more to ${milestone.next} days`
            : "Every milestone reached."}
        </p>
      </Link>

      <div className="mt-7 flex min-h-0 flex-1 flex-col [@media(max-height:900px)]:mt-4">
        <div className="flex items-center justify-between px-1">
          <span className="micro-label text-muted">Projects</span>
          <ProjectDialog />
        </div>
        <div className="mt-1.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5">
          <ProjectLink
            href="/tasks?project=inbox"
            label="Inbox"
            count={data.inboxCount}
            active={pathname === "/tasks" && activeProject === "inbox"}
            icon={<Inbox className="text-muted-2 h-3.5 w-3.5" />}
          />
          {data.projects.map((project) => (
            <ProjectLink
              key={project.id}
              href={`/tasks?project=${project.id}`}
              label={project.name}
              count={data.projectCounts[project.id] ?? 0}
              active={pathname === "/tasks" && activeProject === project.id}
              dotColor={project.color}
              menu={<ProjectMenu project={project} />}
            />
          ))}
          {data.projects.length === 0 ? (
            <p className="text-muted px-2.5 py-2 text-[11px] leading-relaxed">
              Projects keep related tasks together.
            </p>
          ) : null}
        </div>
      </div>

      {data.settings.leaderboardEnabled ? (
        <nav aria-label="Squads" className="mt-6 shrink-0 [@media(max-height:900px)]:hidden">
          <p className="micro-label text-muted px-1">Squads</p>
          <ul className="mt-1.5 space-y-0.5">
            {SQUAD_DEFINITIONS.map((squad) => {
              const active = pathname === `/leaderboard/groups/${squad.slug}`;
              return (
                <li key={squad.slug}>
                  <Link
                    href={`/leaderboard/groups/${squad.slug}`}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-8 items-center gap-2.5 rounded-sm px-2.5 text-[12.5px] transition-colors ${
                      active
                        ? "bg-surface-2 text-ink font-medium"
                        : "text-muted hover:bg-surface-2/60 hover:text-ink"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: squad.color }}
                    />
                    <span className="truncate">{squad.name}</span>
                    <span className="text-ink-soft tabular ml-auto text-[10px]">
                      {squad.requiredHours}h+
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      <TerrainBand className="mt-4 h-12 shrink-0 opacity-80 [@media(max-height:900px)]:hidden" />
      <div className="shrink-0 pt-3">
        <TimerDock />
      </div>
      <div className="text-muted mt-3 flex shrink-0 items-center justify-between px-1 text-[10px]">
        <span>Local-first</span>
        <span className="tabular">v0.1</span>
      </div>
    </aside>
  );
}

function ProjectLink({
  href,
  label,
  count,
  active,
  icon,
  dotColor,
  menu,
}: {
  href: string;
  label: string;
  count: number;
  active: boolean;
  icon?: React.ReactNode;
  dotColor?: string;
  menu?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "group flex items-center rounded-sm transition-colors",
        active ? "bg-surface-2" : "hover:bg-surface-2/60",
      )}
    >
      <Link
        href={href}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-1.5 text-[12.5px]",
          active ? "text-ink" : "text-muted hover:text-ink",
        )}
      >
        {dotColor ? (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: dotColor }}
          />
        ) : (
          icon
        )}
        <span className="truncate">{label}</span>
        {count > 0 ? (
          <span className="tabular text-muted-2 ml-auto text-[10px]">{count}</span>
        ) : null}
      </Link>
      {menu}
    </div>
  );
}

function ProjectMenu({ project }: { project: Project }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function archive() {
    startTransition(async () => {
      const result = await archiveProjectAction({ id: project.id });
      if (result.ok) {
        toast.success("Project archived");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="text-muted hover:bg-surface-3 hover:text-ink mr-1 grid h-6 w-6 shrink-0 place-items-center rounded-xs opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
          aria-label={`Project options for ${project.name}`}
        >
          <MoreHorizontal className="h-3.5 w-3.5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={pending} onSelect={archive}>
          <Archive className="text-muted h-4 w-4" />
          Archive project
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
