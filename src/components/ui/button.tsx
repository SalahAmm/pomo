import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "quiet";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-signal-strong text-signal-on hover:bg-signal-hover border border-transparent",
  secondary:
    "border border-hairline bg-surface text-ink hover:border-hairline-strong hover:bg-surface-2",
  ghost: "border border-transparent text-ink-soft hover:bg-surface-2 hover:text-ink",
  danger:
    "border border-hairline bg-surface text-signal-ink hover:border-signal/40 hover:bg-signal-soft",
  quiet: "border border-transparent text-muted hover:text-ink",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 gap-1.5 px-2.5 text-[13px]",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2.5 px-5 text-[15px]",
  icon: "h-10 w-10",
  "icon-sm": "h-8 w-8",
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  asChild?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "secondary", size = "md", asChild = false, type, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        ref={ref}
        type={asChild ? type : (type ?? "button")}
        className={cn(
          "inline-flex items-center justify-center rounded-sm font-medium whitespace-nowrap transition-[background-color,border-color,color,transform,opacity] duration-150 ease-[var(--ease-signal)] select-none active:translate-y-px disabled:pointer-events-none disabled:opacity-45",
          variantClasses[variant],
          sizeClasses[size],
          className,
        )}
        {...props}
      />
    );
  },
);
Button.displayName = "Button";
