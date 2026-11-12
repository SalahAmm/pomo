"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useTimerStore } from "@/features/timer/store";
import { useTimerActions } from "@/features/timer/use-timer-actions";
import { cn } from "@/lib/utils";

export interface StartFocusButtonProps {
  taskId: string | null;
  taskTitle?: string;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  disabled?: boolean;
  className?: string;
}

export function StartFocusButton({
  taskId,
  taskTitle,
  label,
  variant = "ghost",
  size = "icon-sm",
  disabled = false,
  className,
}: StartFocusButtonProps) {
  const router = useRouter();
  const actions = useTimerActions();
  const pending = useTimerStore((state) => state.pending);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  async function begin() {
    const current = useTimerStore.getState().machine;
    if (current.status === "running" || current.status === "paused") {
      if (current.mode === "focus" && current.taskId === taskId) {
        router.push("/focus");
        return;
      }
      setConfirmOpen(true);
      return;
    }
    const started = await actions.start("focus", taskId);
    if (started) {
      router.push("/focus");
    }
  }

  async function switchTask() {
    setSwitching(true);
    const ended = await actions.finalize("abandon");
    if (!ended) {
      setSwitching(false);
      return;
    }
    const started = await actions.start("focus", taskId);
    setSwitching(false);
    setConfirmOpen(false);
    if (started) {
      router.push("/focus");
    }
  }

  const button = (
    <Button
      variant={variant}
      size={size}
      onClick={() => void begin()}
      disabled={disabled || pending}
      className={cn(className)}
      aria-label={label ?? `Start focus${taskTitle ? ` on ${taskTitle}` : ""}`}
    >
      <Play className="h-3.5 w-3.5" />
      {label}
    </Button>
  );

  return (
    <>
      {label ? (
        button
      ) : (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent>Start focus</TooltipContent>
        </Tooltip>
      )}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="A session is already running"
        description={
          taskTitle
            ? `End the current session and start focusing on “${taskTitle}”?`
            : "End the current session and start a new focus session?"
        }
        confirmLabel="End & switch"
        variant="danger"
        pending={switching}
        onConfirm={switchTask}
      />
    </>
  );
}
