"use client";

import type { TimerSnapshotPayload } from "@/lib/domain";

const CHANNEL_NAME = "pomo-timer-sync";

let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
    return null;
  }
  if (!channel) {
    channel = new BroadcastChannel(CHANNEL_NAME);
  }
  return channel;
}

/**
 * Notify other windows (main/mini Electron windows, other tabs) that the
 * timer payload changed. The server is the source of truth; this only
 * speeds convergence between windows that each hold their own store.
 */
export function broadcastTimerPayload(payload: TimerSnapshotPayload): void {
  try {
    getChannel()?.postMessage(payload);
  } catch {
    // A failed broadcast degrades to focus-refetch in the other window.
  }
}

export function subscribeTimerPayload(
  handler: (payload: TimerSnapshotPayload) => void,
): () => void {
  const ch = getChannel();
  if (!ch) {
    return () => undefined;
  }
  const listener = (event: MessageEvent<TimerSnapshotPayload>) => {
    if (event.data && typeof event.data === "object" && "timer" in event.data) {
      handler(event.data);
    }
  };
  ch.addEventListener("message", listener);
  return () => ch.removeEventListener("message", listener);
}
