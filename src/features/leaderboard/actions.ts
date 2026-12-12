"use server";

import { z } from "zod";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import { joinGroup } from "./service";

export async function joinGroupAction(squadSlug: unknown): Promise<ActionResult<{ ok: true }>> {
  const parsed = z.string().min(1).max(60).safeParse(squadSlug);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    await joinGroup(parsed.data);
    return actionOk({ ok: true });
  } catch (error) {
    return actionError(errorMessage(error));
  }
}
