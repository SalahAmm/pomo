import type { TimerMode } from "@/lib/domain";

export const FOCUS_COMPLETED_EVENT = "pomo:focus-completed";

export interface FocusCompletedDetail {
  startedAt: string;
  mode: TimerMode;
}

export function dispatchFocusCompleted(detail: FocusCompletedDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<FocusCompletedDetail>(FOCUS_COMPLETED_EVENT, { detail }));
}

export function isFocusCompletedEvent(event: Event): event is CustomEvent<FocusCompletedDetail> {
  return (
    event.type === FOCUS_COMPLETED_EVENT &&
    "detail" in event &&
    typeof (event as CustomEvent<FocusCompletedDetail>).detail?.startedAt === "string"
  );
}
