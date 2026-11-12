import { formatMinutes } from "@/lib/format";
import type { ProjectStat } from "./aggregate";

export function ProjectBreakdown({ projects }: { projects: ProjectStat[] }) {
  const maxSeconds = Math.max(1, ...projects.map((project) => project.focusSeconds));

  if (projects.length === 0) {
    return (
      <p className="text-muted py-6 text-center text-[12px]">
        Focus sessions will break down by project here.
      </p>
    );
  }

  return (
    <ul className="space-y-3.5">
      {projects.map((project) => (
        <li key={project.projectId ?? "none"}>
          <div className="flex items-center gap-2">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: project.color }}
            />
            <span className="text-ink min-w-0 flex-1 truncate text-[12px] font-medium">
              {project.name}
            </span>
            <span className="tabular text-ink-soft shrink-0 text-[11px]">
              {formatMinutes(project.focusSeconds / 60)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-2 pl-4">
            <div className="bg-hairline/70 h-1 flex-1 overflow-hidden rounded-full">
              <div
                className="animate-fade-in h-full rounded-full transition-[width] duration-500 ease-[var(--ease-signal)]"
                style={{
                  width: `${(project.focusSeconds / maxSeconds) * 100}%`,
                  backgroundColor: project.color,
                }}
              />
            </div>
            <span className="tabular text-muted-2 w-16 shrink-0 text-right text-[9px]">
              {project.completedPomodoros} {project.completedPomodoros === 1 ? "pom" : "poms"}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
