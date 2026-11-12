"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListChecks, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import type { Subtask } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { updateSubtaskAction } from "./actions";

export interface SubtaskChecklistProps {
  subtasks: Subtask[];
  onEdit?: () => void;
  compact?: boolean;
  className?: string;
}

export function SubtaskChecklist({
  subtasks,
  onEdit,
  compact = false,
  className,
}: SubtaskChecklistProps) {
  const router = useRouter();
  const [items, setItems] = useState(subtasks);
  const [source, setSource] = useState(subtasks);
  const [savingIds, setSavingIds] = useState<string[]>([]);

  if (source !== subtasks) {
    setSource(subtasks);
    setItems(subtasks);
  }

  const done = items.filter((item) => item.completed).length;

  async function toggle(subtask: Subtask, completed: boolean) {
    if (savingIds.includes(subtask.id)) {
      return;
    }
    setSavingIds((ids) => [...ids, subtask.id]);
    setItems((current) =>
      current.map((item) => (item.id === subtask.id ? { ...item, completed } : item)),
    );
    const result = await updateSubtaskAction({ id: subtask.id, completed });
    setSavingIds((ids) => ids.filter((id) => id !== subtask.id));
    if (result.ok) {
      router.refresh();
      return;
    }
    setItems((current) =>
      current.map((item) => (item.id === subtask.id ? { ...item, completed: !completed } : item)),
    );
    toast.error(result.error);
  }

  return (
    <div
      className={cn(
        "border-hairline bg-ground/50 animate-fade-up w-full rounded-md border text-left",
        compact ? "p-2.5" : "p-3",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-muted flex min-w-0 items-center gap-1.5">
          <ListChecks className="h-3.5 w-3.5 shrink-0" />
          <p className="micro-label">Subtasks</p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="tabular text-muted text-[10px]">
            {done}/{items.length} done
          </span>
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="text-muted hover:bg-surface-2 hover:text-ink ml-0.5 grid h-6 w-6 place-items-center rounded-xs transition-colors"
              aria-label="Edit task and subtasks"
            >
              <Pencil className="h-3 w-3" />
            </button>
          ) : null}
        </div>
      </div>

      <ul
        className={cn(
          "mt-2 space-y-0.5 overflow-y-auto pr-1",
          compact ? "max-h-24" : "max-h-28 sm:max-h-40",
        )}
      >
        {items.map((subtask) => (
          <li key={subtask.id} className="flex items-start gap-2 rounded-xs px-0.5 py-1">
            <Checkbox
              checked={subtask.completed}
              onCheckedChange={(checked) => void toggle(subtask, checked === true)}
              disabled={savingIds.includes(subtask.id)}
              aria-label={
                subtask.completed
                  ? `Mark ${subtask.title} incomplete`
                  : `Mark ${subtask.title} complete`
              }
              className="mt-px"
            />
            <span
              className={cn(
                "min-w-0 flex-1 text-[12px] leading-5",
                subtask.completed ? "text-muted line-through" : "text-ink-soft",
              )}
            >
              {subtask.title}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
