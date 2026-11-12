"use client";

import { useTheme } from "next-themes";
import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <SonnerToaster
      theme={resolvedTheme === "dark" ? "dark" : "light"}
      position="bottom-right"
      offset={20}
      gap={8}
      toastOptions={{
        classNames: {
          toast:
            "!rounded-md !border !border-hairline !bg-surface !text-ink !shadow-float !font-sans",
          title: "!text-sm !font-medium",
          description: "!text-xs !text-muted",
          actionButton: "!bg-ink !text-ground !rounded-xs",
          cancelButton: "!bg-surface-2 !text-ink !rounded-xs",
        },
      }}
    />
  );
}
