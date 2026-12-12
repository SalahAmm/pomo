"use client";

import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { MotionProvider } from "@/components/motion/motion-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TaskEditorProvider } from "@/features/tasks/task-editor-provider";
import type { ShellData } from "./data";
import { CommandPalette } from "./command-palette";
import { MobileNav } from "./mobile-nav";
import { Onboarding } from "./onboarding";
import { Sidebar } from "./sidebar";
import { TopBar } from "./topbar";

export function AppShell({ data, children }: { data: ShellData; children: React.ReactNode }) {
  const pathname = usePathname();

  // The Electron pop-out loads in its own always-on-top window: render the
  // bare page (motion settings still apply) with no sidebar/topbar chrome.
  if (pathname === "/mini-timer") {
    return <MotionProvider reducedMotion={data.settings.reduceMotion}>{children}</MotionProvider>;
  }

  return (
    <TooltipProvider delayDuration={300}>
      <MotionProvider reducedMotion={data.settings.reduceMotion}>
        <TaskEditorProvider
          projects={data.projects}
          today={data.today}
          focusMinutes={data.settings.focusMinutes}
        >
          <a
            href="#main"
            className="focus:bg-ink focus:text-ground sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-sm focus:px-3 focus:py-2 focus:text-sm"
          >
            Skip to content
          </a>
          <div className="min-h-dvh lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
            <Suspense
              fallback={
                <aside className="border-hairline bg-ground sticky top-0 hidden h-dvh border-r lg:block" />
              }
            >
              <Sidebar data={data} />
            </Suspense>
            <div className="flex min-h-dvh min-w-0 flex-col">
              <TopBar streak={data.streak} />
              <main id="main" className="flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pb-14">
                <div className="mx-auto w-full max-w-[1160px]">{children}</div>
              </main>
            </div>
          </div>
          <MobileNav leaderboardEnabled={data.settings.leaderboardEnabled} />
          <CommandPalette data={data} />
          <Onboarding onboarded={data.onboarded} />
        </TaskEditorProvider>
      </MotionProvider>
    </TooltipProvider>
  );
}
