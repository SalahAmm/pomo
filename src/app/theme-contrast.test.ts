import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`missing theme block ${selector}`);
  const body = css.slice(start).match(/\{([\s\S]*?)\n\}/)?.[1] ?? "";
  const vars: Record<string, string> = {};
  for (const match of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    vars[match[1]!] = match[2]!;
  }
  return vars;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5]
    .map((s) => parseInt(hex.slice(s, s + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1! + 0.05) / (l2! + 0.05);
}

const THEMES: Record<string, Record<string, string>> = {
  Paper: block(":root"),
  Obsidian: block(".dark"),
  Porcelain: block(':root[data-palette="ocean"]'),
  "Midnight Ocean": block('.dark[data-palette="ocean"]'),
  Sand: block(':root[data-palette="forest"]'),
  "Forest Ink": block('.dark[data-palette="forest"]'),
};

/** Foreground/background token pairs actually used for text in components. */
const TEXT_PAIRS: Array<[string, string]> = [
  ["ink", "ground"],
  ["ink", "surface"],
  ["ink-soft", "surface"],
  ["muted", "surface"],
  ["muted-2", "surface"],
  ["signal-strong", "ground"],
  ["signal-strong", "surface"],
  ["signal-strong", "signal-soft"],
  ["signal-on", "signal"],
  ["signal-ink", "signal-soft"],
  ["positive", "surface"],
  ["positive", "positive-soft"],
];

describe("theme token contrast (WCAG AA 4.5:1 for text pairs)", () => {
  for (const [name, vars] of Object.entries(THEMES)) {
    it(`${name} passes all text pairs`, () => {
      for (const [fg, bg] of TEXT_PAIRS) {
        expect(vars[fg], `${name} ${fg} defined`).toBeDefined();
        expect(vars[bg], `${name} ${bg} defined`).toBeDefined();
        expect(contrast(vars[fg]!, vars[bg]!), `${name}: ${fg} on ${bg}`).toBeGreaterThanOrEqual(
          4.5,
        );
      }
    });
  }
});
