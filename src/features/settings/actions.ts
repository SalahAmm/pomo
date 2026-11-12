"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import type { Settings } from "@/lib/domain";
import { importSchema, settingsUpdateSchema } from "@/lib/validation";
import { importBackup } from "./backup";
import * as settingsService from "./service";

const onboardingSchema = z.object({
  withSamples: z.boolean(),
});

async function mutate<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    revalidatePath("/", "layout");
    return actionOk(data);
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

export async function updateSettingsAction(input: unknown): Promise<ActionResult<Settings>> {
  const parsed = settingsUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(() => settingsService.updateSettingsFromInput(parsed.data));
}

export async function completeOnboardingAction(
  input: unknown,
): Promise<ActionResult<{ onboarded: true }>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await settingsService.completeOnboarding(parsed.data.withSamples);
    return { onboarded: true } as const;
  });
}

export async function seedDataAction(): Promise<ActionResult<{ seeded: true }>> {
  return mutate(async () => {
    await settingsService.seedData();
    return { seeded: true } as const;
  });
}

export async function resetDataAction(): Promise<ActionResult<{ reset: true }>> {
  return mutate(async () => {
    await settingsService.resetEverything();
    return { reset: true } as const;
  });
}

export async function importDataAction(input: unknown): Promise<ActionResult<{ imported: true }>> {
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  return mutate(async () => {
    await importBackup(parsed.data.json);
    return { imported: true } as const;
  });
}
