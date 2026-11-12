import { describe, expect, it } from "vitest";
import emberAnimation from "./lottie-assets/streak-ember.json";
import keptAnimation from "./lottie-assets/streak-kept.json";
import milestoneAnimation from "./lottie-assets/streak-milestone.json";

type Keyframe = Record<string, unknown>;

interface AnimatedProperty {
  path: string;
  keyframes: Keyframe[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function collectAnimatedProperties(
  value: unknown,
  path: string,
  properties: AnimatedProperty[],
): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) =>
      collectAnimatedProperties(item, `${path}[${index}]`, properties),
    );
    return;
  }
  if (!isRecord(value)) return;

  if (value.a === 1 && Array.isArray(value.k)) {
    const keyframes = value.k;
    if (
      keyframes.length > 0 &&
      keyframes.every((keyframe) => isRecord(keyframe) && typeof keyframe.t === "number")
    ) {
      properties.push({ path, keyframes: keyframes as Keyframe[] });
      return;
    }
  }

  for (const [key, item] of Object.entries(value)) {
    collectAnimatedProperties(item, path ? `${path}.${key}` : key, properties);
  }
}

function easingDimension(value: unknown): number | null {
  if (!isRecord(value)) return null;
  if (!Array.isArray(value.x) || !Array.isArray(value.y)) return null;
  return value.x.length === value.y.length ? value.x.length : null;
}

const animations = [
  ["streak-ember.json", emberAnimation],
  ["streak-kept.json", keptAnimation],
  ["streak-milestone.json", milestoneAnimation],
] as const;

describe("Lottie assets", () => {
  for (const [name, animation] of animations) {
    it(`${name} has complete keyframe data`, () => {
      const properties: AnimatedProperty[] = [];
      collectAnimatedProperties(animation, "", properties);

      expect(properties.length).toBeGreaterThan(0);

      for (const property of properties) {
        let previousTime = -1;

        property.keyframes.forEach((keyframe, index) => {
          const label = `${property.path}[${index}]`;
          const time = keyframe.t;

          expect(typeof time, `${label}.t`).toBe("number");
          if (typeof time === "number") {
            expect(time, `${label}.t is ordered`).toBeGreaterThan(previousTime);
            previousTime = time;
          }

          const start = keyframe.s;
          const end = keyframe.e;
          expect(Array.isArray(start), `${label}.s`).toBe(true);
          expect(Array.isArray(end), `${label}.e`).toBe(true);

          if (!Array.isArray(start)) return;
          const dimensions = start.length;
          if (Array.isArray(end)) {
            expect(end.length, `${label}.e dimensions`).toBe(dimensions);
          }

          for (const [easingName, easing] of [
            ["i", keyframe.i],
            ["o", keyframe.o],
          ] as const) {
            expect(isRecord(easing), `${label}.${easingName}`).toBe(true);
            expect(easingDimension(easing), `${label}.${easingName} dimensions`).toBe(dimensions);
          }
        });
      }
    });
  }
});
