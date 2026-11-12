import * as React from "react";
import { cn } from "@/lib/utils";

type BadgeVariant = "neutral" | "signal" | "positive" | "warning" | "outline";

const variants: Record<BadgeVariant, string> = {
  neutral: "border-transparent bg-surface-2 text-ink-soft",
  signal: "border-transparent bg-signal-soft text-signal-ink",
  positive: "border-transparent bg-positive-soft text-positive",
  warning: "border-transparent bg-warning-soft text-warning",
  outline: "border-hairline bg-transparent text-muted",
};

export function Badge({
  className,
  variant = "neutral",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { variant?: BadgeVariant }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] leading-5 font-medium",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
