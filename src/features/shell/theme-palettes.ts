export const PALETTE_STORAGE_KEY = "pomo-palette";

export const PALETTES = [
  {
    id: "ember",
    label: "Ember",
    lightName: "Paper",
    darkName: "Obsidian",
    swatch: { light: "#d92d20", dark: "#f05a4e" },
  },
  {
    id: "ocean",
    label: "Ocean",
    lightName: "Porcelain",
    darkName: "Midnight Ocean",
    swatch: { light: "#2f6fed", dark: "#4da3ff" },
  },
  {
    id: "forest",
    label: "Forest",
    lightName: "Sand",
    darkName: "Forest Ink",
    swatch: { light: "#bc4a12", dark: "#84cc5a" },
  },
] as const;

export type PaletteId = (typeof PALETTES)[number]["id"];

export function isPaletteId(value: string | null | undefined): value is PaletteId {
  return value === "ember" || value === "ocean" || value === "forest";
}

/** Inline pre-paint script: applies the stored palette before React hydrates. */
export const PALETTE_INIT_SCRIPT = `try{var p=localStorage.getItem('${PALETTE_STORAGE_KEY}');if(p==='ocean'||p==='forest'){document.documentElement.dataset.palette=p}}catch(e){}`;
