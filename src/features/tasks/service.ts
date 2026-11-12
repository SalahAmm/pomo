import { connection } from "next/server";
import { getDb } from "@/db/client";
import {
  createProject,
  createSubtask,
  createTask,
  deleteSubtask,
  getSettings,
  listProjects,
  listTasks,
  reorderTasks,
  softDeleteTask,
  toggleTaskCompleted,
  updateProject,
  updateSubtask,
  updateTask,
  archiveProject,
  getTaskWithMeta,
} from "@/db/repositories";
import { todayKey } from "@/lib/dates";
import { projectColorAt, type TaskView } from "@/lib/domain";
import type { ProjectInput, TaskInput } from "@/lib/validation";
import { stopTimerForTask } from "@/features/timer/service";
import { parseQuickAdd } from "./quick-add-parser";

export interface TasksPageParams {
  view: TaskView;
  projectId?: string | null;
  search?: string;
}

export async function getTasksPageData(params: TasksPageParams) {
  await connection();
  const db = await getDb();
  const settings = await getSettings(db);
  const today = todayKey(settings.timeZone);

  const [projects, tasks, allTasks, completedTasks] = await Promise.all([
    listProjects(db),
    listTasks(db, {
      view: params.view,
      projectId: params.projectId,
      search: params.search,
      today,
    }),
    listTasks(db, { view: "all", today }),
    listTasks(db, { view: "completed", today, limit: 50 }),
  ]);

  const projectCounts: Record<string, number> = {};
  let inboxCount = 0;
  for (const task of allTasks) {
    if (task.projectId) {
      projectCounts[task.projectId] = (projectCounts[task.projectId] ?? 0) + 1;
    } else {
      inboxCount += 1;
    }
  }

  return {
    projects,
    tasks,
    today,
    settings,
    projectCounts,
    inboxCount,
    todayCount: allTasks.filter((task) => !task.dueDate || task.dueDate <= today).length,
    upcomingCount: allTasks.filter((task) => task.dueDate && task.dueDate > today).length,
    completedCount: completedTasks.length,
    allCount: allTasks.length,
  };
}

export async function getTaskEditorData(taskId?: string) {
  const db = await getDb();
  const [projects, task] = await Promise.all([
    listProjects(db),
    taskId ? getTaskWithMeta(db, taskId) : Promise.resolve(null),
  ]);
  return { projects, task };
}

export async function quickAddTask(text: string, defaultProjectId?: string | null) {
  const db = await getDb();
  const settings = await getSettings(db);
  const parsed = parseQuickAdd(text);
  if (!parsed) {
    throw new Error("Type a task first");
  }

  let projectId = defaultProjectId ?? null;
  if (parsed.projectName) {
    const projects = await listProjects(db);
    const existing = projects.find(
      (project) => project.name.toLowerCase() === parsed.projectName?.toLowerCase(),
    );
    if (existing) {
      projectId = existing.id;
    } else {
      const project = await createProject(db, {
        name: parsed.projectName,
        color: projectColorAt(projects.length),
      });
      projectId = project.id;
    }
  }

  return createTask(db, {
    title: parsed.title,
    projectId,
    estimatedPomodoros: parsed.estimatedPomodoros,
    dueDate: todayKey(settings.timeZone),
  });
}

function withDueTime(input: TaskInput): TaskInput {
  return { ...input, dueTime: input.dueDate ? input.dueTime : null };
}

export async function createTaskFromInput(input: TaskInput) {
  const db = await getDb();
  return createTask(db, withDueTime(input));
}

export async function updateTaskFromInput(input: TaskInput & { id: string }) {
  const db = await getDb();
  return updateTask(db, input.id, withDueTime(input));
}

export async function setTaskCompleted(id: string, completed: boolean) {
  const db = await getDb();
  if (completed) {
    await stopTimerForTask(id);
  }
  return toggleTaskCompleted(db, id, completed);
}

export async function deleteTaskById(id: string) {
  const db = await getDb();
  await stopTimerForTask(id);
  await softDeleteTask(db, id);
}

export async function reorderTaskList(ids: string[]) {
  const db = await getDb();
  await reorderTasks(db, ids);
}

export async function createProjectFromInput(input: ProjectInput) {
  const db = await getDb();
  return createProject(db, input);
}

export async function updateProjectFromInput(input: ProjectInput & { id: string }) {
  const db = await getDb();
  return updateProject(db, input.id, input);
}

export async function archiveProjectById(id: string) {
  const db = await getDb();
  await archiveProject(db, id);
}

export async function createSubtaskForTask(taskId: string, title: string) {
  const db = await getDb();
  return createSubtask(db, taskId, title);
}

export async function updateSubtaskById(
  id: string,
  input: { title?: string; completed?: boolean },
) {
  const db = await getDb();
  return updateSubtask(db, id, input);
}

export async function deleteSubtaskById(id: string) {
  const db = await getDb();
  await deleteSubtask(db, id);
}
