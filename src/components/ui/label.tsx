import * as React from "react";
import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return (
    <label
      className={cn(
        "text-muted mb-1.5 block text-[10px] font-semibold tracking-[0.14em] uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function FieldHint({ className, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("text-muted mt-1.5 text-xs leading-relaxed", className)} {...props} />;
}
