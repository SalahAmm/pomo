"use server";

import { z } from "zod";
import {
  actionError,
  actionOk,
  errorMessage,
  zodMessage,
  type ActionResult,
} from "@/lib/action-result";
import { getBotEntry, joinGroup } from "./service";
import type { LeaderboardEntry } from "./types";

export async function getBotProfileAction(slug: unknown): Promise<ActionResult<LeaderboardEntry>> {
  const parsed = z.string().min(1).max(60).safeParse(slug);
  if (!parsed.success) {
    return actionError(zodMessage(parsed.error));
  }
  try {
    const entry = await getBotEntry(parsed.data);
    if (!entry) {
      return actionError("Bot not found.");
    }
    return actionOk(entry);
  } catch (error) {
    return actionError(errorMessage(error));
  }
}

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
