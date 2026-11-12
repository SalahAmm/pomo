"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, RotateCcw, Sprout, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Textarea } from "@/components/ui/input";
import { FieldHint, Label } from "@/components/ui/label";
import { importDataAction, resetDataAction, seedDataAction } from "./actions";

export function DataSection({
  counts,
}: {
  counts: { projects: number; tasks: number; sessions: number };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showImport, setShowImport] = useState(false);
  const [json, setJson] = useState("");
  const [confirmImport, setConfirmImport] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const workspaceEmpty = counts.projects === 0 && counts.tasks === 0;

  function runImport() {
    startTransition(async () => {
      const result = await importDataAction({ json });
      if (result.ok) {
        setConfirmImport(false);
        setShowImport(false);
        setJson("");
        toast.success("Backup imported");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function runReset() {
    startTransition(async () => {
      const result = await resetDataAction();
      if (result.ok) {
        setConfirmReset(false);
        toast.success("Workspace reset");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  function runSeed() {
    startTransition(async () => {
      const result = await seedDataAction();
      if (result.ok) {
        toast.success("Example tasks added");
        router.refresh();
      } else {
        toast.error(result.error);
      }
    });
  }

  return (
    <section className="border-hairline bg-surface rounded-lg border">
      <header className="border-hairline border-b px-5 py-4">
        <h2 className="text-ink text-[14px] font-medium">Data</h2>
        <p className="text-muted mt-1 text-[11px] leading-relaxed">
          Everything lives in a local database on this device. No account, no cloud. Export a copy
          if it matters.
        </p>
      </header>

      <div className="space-y-5 px-5 py-5">
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Projects", value: counts.projects },
            { label: "Tasks", value: counts.tasks },
            { label: "Sessions", value: counts.sessions },
          ].map((item) => (
            <div key={item.label}>
              <p className="tabular text-ink font-serif text-[1.6rem] leading-none">{item.value}</p>
              <p className="text-muted-2 mt-1 text-[10px] tracking-[0.12em] uppercase">
                {item.label}
              </p>
            </div>
          ))}
        </div>

        <div className="border-hairline flex flex-wrap gap-2 border-t pt-5">
          <Button asChild variant="secondary" size="sm">
            <a href="/api/export?format=json" download>
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </a>
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href="/api/export?format=csv" download>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setShowImport((open) => !open)}>
            <Upload className="h-3.5 w-3.5" />
            Import
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={runSeed}
            disabled={pending || !workspaceEmpty}
            title={
              workspaceEmpty
                ? "Add the example projects and tasks"
                : "Only available in an empty workspace"
            }
          >
            <Sprout className="h-3.5 w-3.5" />
            Add examples
          </Button>
        </div>

        {showImport ? (
          <div className="border-hairline border-t pt-5">
            <Label htmlFor="backup-json">Backup JSON</Label>
            <Textarea
              id="backup-json"
              value={json}
              onChange={(event) => setJson(event.target.value)}
              placeholder='{"app":"pomo","version":1,…}'
              className="font-mono text-[11px]"
            />
            <FieldHint>Importing replaces the current workspace and all settings.</FieldHint>
            <div className="mt-3 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setConfirmImport(true)}
                disabled={pending || json.trim().length < 2}
              >
                Import backup
              </Button>
            </div>
          </div>
        ) : null}

        <div className="border-hairline flex flex-wrap items-start justify-between gap-3 border-t pt-5">
          <div>
            <p className="text-ink text-[12px] font-medium">Reset workspace</p>
            <p className="text-muted mt-0.5 max-w-md text-[11px] leading-relaxed">
              Deletes every project, task, session, and setting. This cannot be undone unless you
              have an export.
            </p>
          </div>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setConfirmReset(true)}
            disabled={pending}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirmImport}
        onOpenChange={setConfirmImport}
        title="Replace this workspace?"
        description="Your current projects, tasks, sessions, and settings will be replaced by the backup."
        confirmLabel="Import & replace"
        variant="danger"
        pending={pending}
        onConfirm={runImport}
      />

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Delete everything?"
        description="All projects, tasks, focus sessions, and settings will be permanently removed from this device."
        confirmLabel="Reset workspace"
        variant="danger"
        pending={pending}
        onConfirm={runReset}
      />
    </section>
  );
}
