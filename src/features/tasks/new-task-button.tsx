"use client";

import { Plus } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useTaskEditor } from "./task-editor-provider";

export function NewTaskButton({
  projectId = null,
  label = "New task",
  variant = "primary",
  size = "md",
  className,
}: {
  projectId?: string | null;
  label?: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  className?: string;
}) {
  const { openCreate } = useTaskEditor();
  return (
    <Button
      variant={variant}
      size={size}
      className={className}
      onClick={() => openCreate(projectId)}
    >
      <Plus className="h-3.5 w-3.5" />
      {label}
    </Button>
  );
}
