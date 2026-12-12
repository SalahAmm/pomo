import { cn } from "@/lib/utils";

/**
 * Paper-cut terrain layers. Fixed hand-tuned ridge paths (never randomized
 * per render) in token colors: far strata in surface-3, mid ridge in
 * signal-soft, near slope in signal at low opacity, with a dotted paper
 * grain. Pure SVG — safe on the server, free at runtime.
 */

const FAR_PATH =
  "M0,64 L70,44 L150,58 L235,30 L320,52 L410,26 L495,48 L585,34 L660,50 L720,38 L720,120 L0,120 Z";
const MID_PATH =
  "M0,84 L90,62 L175,78 L260,54 L350,74 L440,50 L530,72 L615,56 L720,70 L720,120 L0,120 Z";
const NEAR_PATH = "M0,104 L120,88 L230,100 L340,82 L460,98 L570,84 L720,96 L720,120 L0,120 Z";

export function TerrainLayers({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 720 120"
      preserveAspectRatio="none"
      className={cn("h-full w-full", className)}
      aria-hidden="true"
    >
      <path d={FAR_PATH} fill="var(--surface-3)" opacity="0.75" />
      <path d={MID_PATH} fill="var(--signal-soft)" opacity="0.85" />
      <path d={NEAR_PATH} fill="var(--signal)" opacity="0.16" />
    </svg>
  );
}

/** Slim terrain band for page headers and section footers. */
export function TerrainBand({ className }: { className?: string }) {
  return (
    <div
      className={cn("pointer-events-none relative h-14 w-full overflow-hidden", className)}
      aria-hidden="true"
    >
      <TerrainLayers className="absolute inset-0" />
    </div>
  );
}
