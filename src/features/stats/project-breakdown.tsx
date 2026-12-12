import { formatMinutes } from "@/lib/format";
import type { ProjectStat } from "./aggregate";

/** Projects as torn paper strata: each band's torn right edge tracks its share. */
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
    <ul className="space-y-4">
      {projects.map((project, index) => {
        const fraction = project.focusSeconds / maxSeconds;
        const tilt = index % 2 === 0 ? -0.5 : 0.5;
        return (
          <li key={project.projectId ?? "none"}>
            <div className="flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: project.color }}
                aria-hidden="true"
              />
              <span className="text-ink min-w-0 flex-1 truncate text-[12px] font-medium">
                {project.name}
              </span>
              <span className="tabular text-ink-soft shrink-0 text-[11px]">
                {formatMinutes(project.focusSeconds / 60)}
              </span>
              <span className="tabular text-muted-2 w-16 shrink-0 text-right text-[9px]">
                {project.completedPomodoros} {project.completedPomodoros === 1 ? "pom" : "poms"}
              </span>
            </div>
            <div
              className="bg-hairline/70 mt-1.5 h-3.5 overflow-hidden rounded-[3px]"
              aria-hidden="true"
            >
              <div
                className="animate-fade-in h-full transition-[width] duration-500 ease-[var(--ease-signal)]"
                style={{
                  width: `${Math.max(2, fraction * 100)}%`,
                  backgroundColor: project.color,
                  transform: `rotate(${tilt}deg) scale(1.05)`,
                  clipPath:
                    "polygon(0 0, 100% 0, calc(100% - 7px) 38%, 100% 62%, calc(100% - 4px) 100%, 0 100%)",
                }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
