import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, type = "text", ...props }, ref) => (
  <input
    ref={ref}
    type={type}
    className={cn(
      "border-hairline bg-surface text-ink placeholder:text-muted-2 focus:border-ink focus:ring-ink/10 h-10 w-full rounded-sm border px-3 text-sm transition-[border-color,box-shadow] duration-150 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "border-hairline bg-surface text-ink placeholder:text-muted-2 focus:border-ink focus:ring-ink/10 min-h-24 w-full resize-y rounded-sm border px-3 py-2.5 text-sm leading-relaxed transition-[border-color,box-shadow] duration-150 focus:ring-2 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50",
      className,
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
