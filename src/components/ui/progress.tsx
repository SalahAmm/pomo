import * as React from "react";
import { cn } from "@/lib/utils";

export function Progress({
  value,
  className,
  indicatorClassName,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  value: number;
  indicatorClassName?: string;
}) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={cn("bg-surface-3 h-1 w-full overflow-hidden rounded-full", className)}
      {...props}
    >
      <div
        className={cn(
          "bg-signal h-full rounded-full transition-[width] duration-500 ease-[var(--ease-signal)]",
          indicatorClassName,
        )}
        style={{ width: `${clamped * 100}%` }}
      />
    </div>
  );
}
