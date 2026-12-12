"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { isPaletteId, PALETTES, PALETTE_STORAGE_KEY, type PaletteId } from "./theme-palettes";

const PALETTE_EVENT = "pomo:palette-change";

const PaletteContext = createContext<{ palette: PaletteId; setPalette: (id: PaletteId) => void }>({
  palette: "ember",
  setPalette: () => undefined,
});

export function usePalette() {
  return useContext(PaletteContext);
}

function subscribeToPalette(onChange: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === PALETTE_STORAGE_KEY) {
      applyPalette(isPaletteId(event.newValue) ? event.newValue : "ember");
    }
    onChange();
  }
  window.addEventListener(PALETTE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(PALETTE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

function getPaletteSnapshot(): PaletteId {
  const fromAttr = document.documentElement.dataset.palette;
  if (isPaletteId(fromAttr)) return fromAttr;
  try {
    const stored = localStorage.getItem(PALETTE_STORAGE_KEY);
    return isPaletteId(stored) ? stored : "ember";
  } catch {
    return "ember";
  }
}

function getServerPaletteSnapshot(): PaletteId {
  return "ember";
}

function applyPalette(id: PaletteId) {
  if (id === "ember") {
    delete document.documentElement.dataset.palette;
  } else {
    document.documentElement.dataset.palette = id;
  }
  try {
    localStorage.setItem(PALETTE_STORAGE_KEY, id);
  } catch {
    // Storage unavailable (private mode): palette applies for this session only.
  }
  window.dispatchEvent(new Event(PALETTE_EVENT));
}

export function PaletteProvider({ children }: { children: ReactNode }) {
  const palette = useSyncExternalStore(
    subscribeToPalette,
    getPaletteSnapshot,
    getServerPaletteSnapshot,
  );

  const setPalette = useCallback((id: PaletteId) => {
    applyPalette(id);
  }, []);

  return (
    <PaletteContext.Provider value={{ palette, setPalette }}>{children}</PaletteContext.Provider>
  );
}

export function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider {...props}>
      <PaletteProvider>{children}</PaletteProvider>
    </NextThemesProvider>
  );
}

export { PALETTES };
