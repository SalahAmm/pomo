import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  title,
  description,
  action,
  visual,
  className,
}: {
  title: string;
  description: string;
  action?: ReactNode;
  visual?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "border-hairline bg-surface/60 flex flex-col items-center rounded-lg border border-dashed px-6 py-10 text-center",
        className,
      )}
    >
      {visual ? <div className="mb-4">{visual}</div> : null}
      <p className="text-ink text-[14px] font-medium">{title}</p>
      <p className="text-muted mt-1.5 max-w-sm text-[12px] leading-relaxed">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
