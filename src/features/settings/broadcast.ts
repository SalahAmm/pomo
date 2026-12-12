"use client";

import type { TimerSnapshotPayload } from "@/lib/domain";

/**
 * Reload the canonical timer payload from the server and broadcast it, so a
 * settings change made in one window (main, mini, or another tab) reaches
 * the others' stores immediately. Lives here so `timer` never imports
 * `settings` at module level (the mini timer imports this helper instead).
 */
export async function broadcastCurrentTimer(): Promise<TimerSnapshotPayload | null> {
  const [{ loadTimerAction }, { broadcastTimerPayload }] = await Promise.all([
    import("@/features/timer/actions"),
    import("@/features/timer/sync"),
  ]);
  const result = await loadTimerAction();
  if (!result.ok) {
    return null;
  }
  broadcastTimerPayload(result.data);
  return result.data;
}
