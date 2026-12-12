import type { Metadata } from "next";
import Link from "next/link";
import { taskViewSchema } from "@/lib/validation";
import type { TaskView } from "@/lib/domain";
import { getTasksPageData } from "@/features/tasks/service";
import { TaskGroups } from "@/features/tasks/task-groups";
import { NewTaskButton } from "@/features/tasks/new-task-button";
import { QuickAdd } from "@/features/tasks/quick-add";
import { TasksToolbar } from "@/features/tasks/tasks-toolbar";
import { TerrainBand } from "@/components/scenes/terrain";

export const metadata: Metadata = {
  title: "Tasks",
};

export default async function TasksPage(props: PageProps<"/tasks">) {
  const params = await props.searchParams;
  const rawView = typeof params.view === "string" ? params.view : undefined;
  const parsedView = taskViewSchema.safeParse(rawView);
  const view: TaskView = parsedView.success ? parsedView.data : "all";

  const rawProject =
    typeof params.project === "string" && params.project.length > 0 ? params.project : null;
  const search = typeof params.q === "string" ? params.q.trim() : "";

  let projectParam = rawProject;
  let projectId: string | null | undefined =
    rawProject === "inbox" ? null : (rawProject ?? undefined);

  let data = await getTasksPageData({ view, projectId, search });

  if (
    projectParam &&
    projectParam !== "inbox" &&
    !data.projects.some((project) => project.id === projectParam)
  ) {
    projectParam = null;
    projectId = undefined;
    data = await getTasksPageData({ view, projectId, search });
  }

  const selectedProject =
    projectParam && projectParam !== "inbox"
      ? (data.projects.find((project) => project.id === projectParam) ?? null)
      : null;
  const isInbox = projectParam === "inbox";
  const projectName = isInbox ? "Inbox" : (selectedProject?.name ?? null);
  const projectColor = selectedProject?.color ?? null;
  const heading = projectName ?? "Tasks";
  const showProject = !projectParam;
  const searching = Boolean(search);

  const description = searching
    ? `${data.tasks.length} ${data.tasks.length === 1 ? "result" : "results"} for “${search}”`
    : view === "completed"
      ? `${data.tasks.length} completed`
      : projectName
        ? `${data.tasks.length} ${data.tasks.length === 1 ? "task" : "tasks"} in ${projectName}`
        : `${data.allCount} tasks · ${data.todayCount} today · ${data.upcomingCount} upcoming`;

  const clearSearchHref = (() => {
    const next = new URLSearchParams();
    if (view !== "all") next.set("view", view);
    if (projectParam) next.set("project", projectParam);
    const query = next.toString();
    return query ? `/tasks?${query}` : "/tasks";
  })();

  return (
    <div className="pb-4">
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="micro-label text-signal-strong">
            Workspace
            {projectName ? ` / ${projectName}` : " / Tasks"}
          </p>
          <h1 className="text-ink mt-2.5 font-serif text-[clamp(2.6rem,6vw,4rem)] leading-[0.92] tracking-[-0.04em]">
            {heading}.
          </h1>
          <p className="text-muted mt-3 text-[13px] leading-relaxed">{description}</p>
        </div>
        <NewTaskButton projectId={projectId ?? null} />
      </header>

      <TerrainBand className="mt-2 h-12 opacity-80" />

      <div className="mt-2">
        <TasksToolbar
          view={view}
          search={search}
          projectParam={projectParam}
          projectName={projectName}
          projectColor={projectColor}
          counts={{
            today: data.todayCount,
            upcoming: data.upcomingCount,
            all: data.allCount,
            completed: data.completedCount,
          }}
          projects={data.projects}
          projectCounts={data.projectCounts}
          inboxCount={data.inboxCount}
        />
      </div>

      <QuickAdd className="mt-4" projectId={projectId ?? null} />

      {data.tasks.length > 0 ? (
        <div className="mt-5">
          <TaskGroups
            tasks={data.tasks}
            view={view}
            today={data.today}
            showProject={showProject}
            searching={searching}
          />
        </div>
      ) : (
        <div className="border-hairline mt-5 rounded-md border border-dashed px-5 py-12 text-center">
          <p className="text-ink text-[14px] font-medium">
            {searching
              ? `No tasks match “${search}”.`
              : view === "completed"
                ? "Nothing completed yet."
                : projectName
                  ? "This project is clear."
                  : "No tasks here."}
          </p>
          <p className="text-muted mx-auto mt-1.5 max-w-sm text-[12px] leading-relaxed">
            {searching
              ? "Try a shorter search, or clear it to see everything."
              : view === "completed"
                ? "Finished tasks land here so you can reopen them if needed."
                : "Add a task above, or start a focus block without one."}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            {searching ? (
              <Link
                href={clearSearchHref}
                className="text-ink-soft text-[12px] underline underline-offset-2"
              >
                Clear search
              </Link>
            ) : (
              <>
                <NewTaskButton projectId={projectId ?? null} size="sm" />
                <Link
                  href="/focus"
                  className="text-muted hover:text-ink text-[12px] underline underline-offset-2"
                >
                  Open focus
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
