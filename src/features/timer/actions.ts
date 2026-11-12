"use server";

import { revalidatePath } from "next/cache";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import type { TimerSnapshotPayload } from "@/lib/domain";
import {
  timerFinalizeSchema,
  timerModeSchema,
  timerStartSchema,
  timerTaskSchema,
} from "@/lib/validation";
import * as timerService from "./service";

async function mutate(
  fn: () => Promise<TimerSnapshotPayload>,
): Promise<ActionResult<TimerSnapshotPayload>> {
  try {
    const data = await fn();
    revalidatePath("/", "layout");
    return actionOk(data);
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function loadTimerAction(): Promise<ActionResult<TimerSnapshotPayload>> {
  try {
    return actionOk(await timerService.loadTimerPayload());
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function startTimerAction(
  input: unknown,
): Promise<ActionResult<TimerSnapshotPayload>> {
  const parsed = timerStartSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => timerService.startTimer(parsed.data));
}

export async function pauseTimerAction(): Promise<ActionResult<TimerSnapshotPayload>> {
  return mutate(() => timerService.pauseTimer());
}

export async function resumeTimerAction(): Promise<ActionResult<TimerSnapshotPayload>> {
  return mutate(() => timerService.resumeTimer());
}

export async function finishTimerAction(): Promise<ActionResult<TimerSnapshotPayload>> {
  return mutate(() => timerService.finishTimer());
}

export async function finalizeTimerAction(
  input: unknown,
): Promise<ActionResult<TimerSnapshotPayload>> {
  const parsed = timerFinalizeSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => timerService.finalizeTimer(parsed.data.action));
}

export async function resetTimerAction(): Promise<ActionResult<TimerSnapshotPayload>> {
  return mutate(() => timerService.resetTimer());
}

export async function setTimerModeAction(
  input: unknown,
): Promise<ActionResult<TimerSnapshotPayload>> {
  const parsed = timerModeSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => timerService.setTimerMode(parsed.data.mode));
}

export async function setTimerTaskAction(
  input: unknown,
): Promise<ActionResult<TimerSnapshotPayload>> {
  const parsed = timerTaskSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => timerService.setTimerTask(parsed.data.taskId));
}
