"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { Project, TaskWithMeta } from "@/lib/domain";
import { TaskEditorDialog } from "./task-editor-dialog";

interface TaskEditorContextValue {
  openCreate: (projectId?: string | null) => void;
  openEdit: (task: TaskWithMeta) => void;
}

const TaskEditorContext = createContext<TaskEditorContextValue | null>(null);

export function TaskEditorProvider({
  projects,
  today,
  focusMinutes,
  children,
}: {
  projects: Project[];
  today: string;
  focusMinutes: number;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TaskWithMeta | null>(null);
  const [defaultProjectId, setDefaultProjectId] = useState<string | null>(null);
  const [editorKey, setEditorKey] = useState(0);

  const openCreate = useCallback((projectId?: string | null) => {
    setEditing(null);
    setDefaultProjectId(projectId ?? null);
    setEditorKey((key) => key + 1);
    setOpen(true);
  }, []);

  const openEdit = useCallback((task: TaskWithMeta) => {
    setEditing(task);
    setDefaultProjectId(null);
    setEditorKey((key) => key + 1);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openCreate, openEdit }), [openCreate, openEdit]);

  return (
    <TaskEditorContext.Provider value={value}>
      {children}
      <TaskEditorDialog
        key={editorKey}
        open={open}
        onOpenChange={setOpen}
        task={editing}
        projects={projects}
        today={today}
        focusMinutes={focusMinutes}
        defaultProjectId={defaultProjectId}
      />
    </TaskEditorContext.Provider>
  );
}

export function useTaskEditor(): TaskEditorContextValue {
  const context = useContext(TaskEditorContext);
  if (!context) {
    throw new Error("useTaskEditor must be used inside TaskEditorProvider");
  }
  return context;
}
