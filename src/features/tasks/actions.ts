"use server";

import { revalidatePath } from "next/cache";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import type { Project, Subtask, Task } from "@/lib/domain";
import {
  projectIdSchema,
  projectInputSchema,
  projectUpdateSchema,
  quickAddSchema,
  subtaskIdSchema,
  subtaskInputSchema,
  subtaskUpdateSchema,
  taskIdSchema,
  taskInputSchema,
  taskReorderSchema,
  taskToggleSchema,
  taskUpdateSchema,
} from "@/lib/validation";
import * as taskService from "./service";

function revalidate() {
  revalidatePath("/", "layout");
}

async function mutate<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    revalidate();
    return actionOk(data);
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function quickAddAction(input: unknown): Promise<ActionResult<Task>> {
  const parsed = quickAddSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.quickAddTask(parsed.data.text, parsed.data.projectId));
}

export async function createTaskAction(input: unknown): Promise<ActionResult<Task>> {
  const parsed = taskInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.createTaskFromInput(parsed.data));
}

export async function updateTaskAction(input: unknown): Promise<ActionResult<Task>> {
  const parsed = taskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.updateTaskFromInput(parsed.data));
}

export async function toggleTaskAction(input: unknown): Promise<ActionResult<Task>> {
  const parsed = taskToggleSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.setTaskCompleted(parsed.data.id, parsed.data.completed));
}

export async function deleteTaskAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = taskIdSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await taskService.deleteTaskById(parsed.data.id);
    return { id: parsed.data.id };
  });
}

export async function reorderTasksAction(input: unknown): Promise<ActionResult<{ ids: string[] }>> {
  const parsed = taskReorderSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await taskService.reorderTaskList(parsed.data.ids);
    return { ids: parsed.data.ids };
  });
}

export async function createProjectAction(input: unknown): Promise<ActionResult<Project>> {
  const parsed = projectInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.createProjectFromInput(parsed.data));
}

export async function updateProjectAction(input: unknown): Promise<ActionResult<Project>> {
  const parsed = projectUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.updateProjectFromInput(parsed.data));
}

export async function archiveProjectAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = projectIdSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await taskService.archiveProjectById(parsed.data.id);
    return { id: parsed.data.id };
  });
}

export async function createSubtaskAction(input: unknown): Promise<ActionResult<Subtask>> {
  const parsed = subtaskInputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => taskService.createSubtaskForTask(parsed.data.taskId, parsed.data.title));
}

export async function updateSubtaskAction(input: unknown): Promise<ActionResult<Subtask>> {
  const parsed = subtaskUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() =>
    taskService.updateSubtaskById(parsed.data.id, {
      title: parsed.data.title,
      completed: parsed.data.completed,
    }),
  );
}

export async function deleteSubtaskAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = subtaskIdSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await taskService.deleteSubtaskById(parsed.data.id);
    return { id: parsed.data.id };
  });
}
