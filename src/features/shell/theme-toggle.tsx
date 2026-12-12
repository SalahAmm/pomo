"use client";

import { Check, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { usePalette } from "./theme-provider";
import { PALETTES, type PaletteId } from "./theme-palettes";

function PaletteDot({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="border-hairline-strong h-3.5 w-3.5 shrink-0 rounded-full border"
      style={{ backgroundColor: color }}
    />
  );
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { palette, setPalette } = usePalette();

  function pick(scheme: "light" | "dark", paletteId: PaletteId) {
    setTheme(scheme);
    setPalette(paletteId);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Change theme">
          {/* Both icons render; CSS picks by scheme — no hydration branch. */}
          <Sun className="h-4 w-4 dark:hidden" />
          <Moon className="hidden h-4 w-4 dark:block" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Light themes</DropdownMenuLabel>
        {PALETTES.map((item) => (
          <DropdownMenuItem key={`light-${item.id}`} onSelect={() => pick("light", item.id)}>
            <PaletteDot color={item.swatch.light} />
            <span className="flex-1">{item.lightName}</span>
            {theme === "light" && palette === item.id ? (
              <Check className="text-signal h-3.5 w-3.5" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Dark themes</DropdownMenuLabel>
        {PALETTES.map((item) => (
          <DropdownMenuItem key={`dark-${item.id}`} onSelect={() => pick("dark", item.id)}>
            <PaletteDot color={item.swatch.dark} />
            <span className="flex-1">{item.darkName}</span>
            {theme === "dark" && palette === item.id ? (
              <Check className="text-signal h-3.5 w-3.5" aria-hidden="true" />
            ) : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme("system")}>
          <Monitor className="text-muted h-4 w-4" aria-hidden="true" />
          <span className="flex-1">System</span>
          {theme === "system" ? (
            <Check className="text-signal h-3.5 w-3.5" aria-hidden="true" />
          ) : null}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
