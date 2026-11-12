import type { TaskView, TaskWithMeta } from "@/lib/domain";
import { formatDateKeyLong } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { TaskRow } from "./task-row";

export interface TaskGroupsProps {
  tasks: TaskWithMeta[];
  view: TaskView;
  today: string;
  showProject?: boolean;
  searching?: boolean;
}

function byDueThenOrder(a: TaskWithMeta, b: TaskWithMeta): number {
  const aDue = a.dueDate ?? "9999-12-31";
  const bDue = b.dueDate ?? "9999-12-31";
  if (aDue !== bDue) {
    return aDue < bDue ? -1 : 1;
  }
  return a.sortOrder - b.sortOrder;
}

function Group({
  label,
  tasks,
  today,
  showProject,
  tone = "muted",
}: {
  label: string;
  tasks: TaskWithMeta[];
  today: string;
  showProject: boolean;
  tone?: "muted" | "signal";
}) {
  if (tasks.length === 0) {
    return null;
  }
  return (
    <section>
      <div className="flex items-center gap-2 pt-1 pb-1">
        <h2 className={cn("micro-label", tone === "signal" ? "text-signal-ink" : "text-muted")}>
          {label}
        </h2>
        <span className="tabular text-muted-2 text-[10px]">{tasks.length}</span>
      </div>
      <div>
        {tasks.map((task) => (
          <TaskRow key={task.id} task={task} today={today} showProject={showProject} />
        ))}
      </div>
    </section>
  );
}

export function TaskGroups({
  tasks,
  view,
  today,
  showProject = true,
  searching = false,
}: TaskGroupsProps) {
  if (searching) {
    return <Group label="Search results" tasks={tasks} today={today} showProject />;
  }

  if (view === "completed") {
    return <Group label="Completed" tasks={tasks} today={today} showProject={showProject} />;
  }

  if (view === "upcoming") {
    const upcoming = tasks
      .filter((task) => Boolean(task.dueDate))
      .slice()
      .sort(byDueThenOrder);
    const groups = new Map<string, TaskWithMeta[]>();
    for (const task of upcoming) {
      if (!task.dueDate) {
        continue;
      }
      const list = groups.get(task.dueDate) ?? [];
      list.push(task);
      groups.set(task.dueDate, list);
    }
    return (
      <div className="space-y-6">
        {[...groups.entries()].map(([key, groupTasks]) => (
          <Group
            key={key}
            label={formatDateKeyLong(key)}
            tasks={groupTasks}
            today={today}
            showProject={showProject}
          />
        ))}
      </div>
    );
  }

  if (view === "today") {
    const overdue = tasks.filter((task) => task.dueDate && task.dueDate < today);
    const dueToday = tasks.filter((task) => task.dueDate === today);
    const anytime = tasks.filter((task) => !task.dueDate);
    return (
      <div className="space-y-6">
        <Group
          label="Overdue"
          tasks={overdue.slice().sort(byDueThenOrder)}
          today={today}
          showProject={showProject}
          tone="signal"
        />
        <Group label="Today" tasks={dueToday} today={today} showProject={showProject} />
        <Group label="Anytime" tasks={anytime} today={today} showProject={showProject} />
      </div>
    );
  }

  const overdue = tasks.filter((task) => task.dueDate && task.dueDate < today);
  const dueToday = tasks.filter((task) => task.dueDate === today);
  const upcoming = tasks.filter((task) => task.dueDate && task.dueDate > today);
  const noDate = tasks.filter((task) => !task.dueDate);

  return (
    <div className="space-y-6">
      <Group
        label="Overdue"
        tasks={overdue.slice().sort(byDueThenOrder)}
        today={today}
        showProject={showProject}
        tone="signal"
      />
      <Group label="Today" tasks={dueToday} today={today} showProject={showProject} />
      <Group
        label="Upcoming"
        tasks={upcoming.slice().sort(byDueThenOrder)}
        today={today}
        showProject={showProject}
      />
      <Group label="No date" tasks={noDate} today={today} showProject={showProject} />
    </div>
  );
}
