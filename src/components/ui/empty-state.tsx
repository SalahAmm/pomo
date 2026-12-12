import type { ReactNode } from "react";
import { EmberCharacter } from "@/components/scenes/ember-character";
import { TerrainLayers } from "@/components/scenes/terrain";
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
        "border-hairline bg-surface/60 relative overflow-hidden rounded-lg border border-dashed px-6 py-8",
        className,
      )}
    >
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-16 opacity-70"
        aria-hidden="true"
      >
        <TerrainLayers className="h-full w-full" />
      </div>
      <div className="relative z-10 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        {visual ? (
          <div className="shrink-0">{visual}</div>
        ) : (
          <EmberCharacter mood="sleep" className="h-20 w-20 shrink-0" />
        )}
        <div>
          <p className="text-ink text-[14px] font-medium">{title}</p>
          <p className="text-muted mt-1.5 max-w-sm text-[12px] leading-relaxed">{description}</p>
          {action ? <div className="mt-4">{action}</div> : null}
        </div>
      </div>
    </div>
  );
}
