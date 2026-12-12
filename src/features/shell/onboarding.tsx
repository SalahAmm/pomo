"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import { EmberCharacter } from "@/components/scenes/ember-character";
import { TerrainLayers } from "@/components/scenes/terrain";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { completeOnboardingAction } from "@/features/settings/actions";

export function Onboarding({ onboarded }: { onboarded: boolean }) {
  const [dismissed, setDismissed] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const open = !onboarded && !dismissed;

  function choose(withSamples: boolean) {
    startTransition(async () => {
      const result = await completeOnboardingAction({ withSamples });
      if (result.ok) {
        setDismissed(true);
        toast.success(withSamples ? "Example workspace ready" : "Welcome to Pomo");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          setDismissed(true);
        }
      }}
    >
      <DialogContent
        showClose={false}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="w-[min(94vw,520px)] p-0"
      >
        <div className="border-hairline relative overflow-hidden border-b px-6 py-7">
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 opacity-70"
            aria-hidden="true"
          >
            <TerrainLayers className="h-full w-full" />
          </div>
          <div className="relative z-10">
            <p className="micro-label text-signal-strong">Pomo</p>
            <div className="flex items-start justify-between gap-4 pr-10">
              <DialogHeader className="mt-3 mb-0 pr-0">
                <DialogTitle className="text-[36px] leading-[0.95] tracking-[-0.035em]">
                  Keep the
                  <br />
                  streak alive.
                </DialogTitle>
                <DialogDescription className="mt-4 max-w-sm text-[14px]">
                  One completed focus a day keeps your streak going. Link a task, estimate it in
                  pomodoros, and make the work visible. No accounts. No cloud.
                </DialogDescription>
              </DialogHeader>
              <EmberCharacter mood="celebrate" className="mt-1 h-24 w-24 shrink-0" />
            </div>
          </div>
        </div>

        <div className="px-6 py-5">
          <div className="border-hairline bg-surface-2/60 rounded-sm border px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-ink text-[13px] font-medium">One focus today</p>
                <p className="text-muted mt-0.5 text-[11px]">
                  Keep the streak alive without breaking stride.
                </p>
              </div>
              <span className="text-ink font-serif text-[24px] leading-none tracking-[-0.03em]">
                6
              </span>
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1.5" aria-hidden="true">
              {Array.from({ length: 7 }, (_, index) => (
                <span
                  key={index}
                  className={
                    index === 6
                      ? "border-signal/40 bg-signal/5 h-7 rounded-xs border"
                      : "border-signal bg-signal h-7 rounded-xs border"
                  }
                />
              ))}
            </div>
          </div>
          <p className="text-muted mt-3 text-[11px] leading-relaxed">
            You can add example tasks later from Settings.
          </p>
        </div>

        <DialogFooter className="border-hairline border-t px-6 py-4">
          <Button variant="secondary" onClick={() => choose(false)} disabled={pending}>
            Start empty
          </Button>
          <Button variant="primary" onClick={() => choose(true)} disabled={pending}>
            <Sparkles className="h-4 w-4" />
            {pending ? "Setting up..." : "Start with examples"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
