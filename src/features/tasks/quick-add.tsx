"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { quickAddAction } from "./actions";
import { parseQuickAdd } from "./quick-add-parser";

export function QuickAdd({
  projectId = null,
  className,
  placeholder = "Add a task — try “Draft brief ~3 #Deep Work”",
}: {
  projectId?: string | null;
  className?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const parsed = parseQuickAdd(text);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!text.trim() || pending) {
      return;
    }
    setPending(true);
    const result = await quickAddAction({ text, projectId });
    if (result.ok) {
      setText("");
      toast.success("Task added");
      router.refresh();
      inputRef.current?.focus();
    } else {
      toast.error(result.error);
    }
    setPending(false);
  }

  return (
    <form
      onSubmit={submit}
      className={cn(
        "border-hairline bg-surface focus-within:border-hairline-strong flex items-center gap-2.5 rounded-md border px-3 py-1.5 transition-colors",
        className,
      )}
    >
      <Plus className="text-muted h-4 w-4 shrink-0" />
      <input
        ref={inputRef}
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        aria-label="Quick add task"
        maxLength={300}
        className="text-ink placeholder:text-muted-2 h-9 min-w-0 flex-1 bg-transparent text-sm outline-none"
      />
      {parsed && (parsed.estimatedPomodoros > 0 || parsed.projectName) ? (
        <div className="text-muted hidden items-center gap-2 text-[10px] sm:flex">
          {parsed.estimatedPomodoros > 0 ? (
            <span className="bg-signal-soft text-signal-ink rounded-full px-2 py-0.5">
              ~{parsed.estimatedPomodoros} poms
            </span>
          ) : null}
          {parsed.projectName ? (
            <span className="bg-surface-2 rounded-full px-2 py-0.5">#{parsed.projectName}</span>
          ) : null}
        </div>
      ) : null}
      <Kbd className="hidden sm:inline-flex">↵</Kbd>
    </form>
  );
}
