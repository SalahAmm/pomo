import type { Metadata } from "next";
import { MiniTimer } from "@/features/timer/mini-timer";

export const metadata: Metadata = {
  title: "Mini timer",
};

/**
 * Bare page loaded by the Electron pop-out window (and directly visitable in
 * a browser). The root layout's TimerProvider supplies live timer state;
 * AppShell renders it without chrome for this pathname.
 */
export default function MiniTimerPage() {
  return <MiniTimer />;
}
