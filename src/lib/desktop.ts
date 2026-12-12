/**
 * Bridge to the Electron desktop shell, injected by `desktop/preload.cjs`.
 * Undefined in a regular browser window — every caller must treat the
 * pop-out as best-effort/no-op there.
 */
import type { MiniSize } from "./domain";

export interface PomoDesktopBridge {
  /** True when this renderer is the always-on-top mini window. */
  isMini: boolean;
  showMini: () => void;
  hideMini: () => void;
  focusMain: () => void;
  setMiniSize: (size: MiniSize) => void;
  setClickThrough: (enabled: boolean) => void;
  onClickThroughChanged: (callback: (enabled: boolean) => void) => () => void;
}

declare global {
  interface Window {
    pomoDesktop?: PomoDesktopBridge;
  }
}

export function getDesktopBridge(): PomoDesktopBridge | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }
  return window.pomoDesktop;
}

export function isMiniWindow(): boolean {
  return getDesktopBridge()?.isMini ?? false;
}
