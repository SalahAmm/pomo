import { describe, expect, it } from "vitest";
import { settingsUpdateSchema } from "./validation";

describe("settingsUpdateSchema", () => {
  it("allows long break intervals above 12", () => {
    const parsed = settingsUpdateSchema.safeParse({ longBreakInterval: 20 });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.longBreakInterval).toBe(20);
    }
  });

  it("still requires a long break interval of at least two", () => {
    expect(settingsUpdateSchema.safeParse({ longBreakInterval: 1 }).success).toBe(false);
  });

  it("accepts the available focus and break end sounds", () => {
    const parsed = settingsUpdateSchema.safeParse({
      focusEndSound: "bell",
      breakEndSound: "bowl",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.focusEndSound).toBe("bell");
      expect(parsed.data.breakEndSound).toBe("bowl");
    }
  });

  it("rejects unknown end sounds", () => {
    expect(settingsUpdateSchema.safeParse({ focusEndSound: "kazoo" }).success).toBe(false);
  });

  it("accepts the pop-out mini timer toggle", () => {
    expect(settingsUpdateSchema.safeParse({ popOutOnStart: true }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ popOutOnStart: false }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ popOutOnStart: "yes" }).success).toBe(false);
  });

  it("accepts pop-out display controls", () => {
    expect(
      settingsUpdateSchema.safeParse({
        miniSize: "compact",
        miniShowTask: false,
        miniShowPips: false,
        miniClickThrough: true,
      }).success,
    ).toBe(true);
    expect(settingsUpdateSchema.safeParse({ miniSize: "huge" }).success).toBe(false);
  });

  it("accepts ambience settings and rejects unknown presets", () => {
    expect(
      settingsUpdateSchema.safeParse({
        ambientPreset: "rainFire",
        ambientVolume: 0.4,
        ambientDuringBreaks: true,
      }).success,
    ).toBe(true);
    expect(settingsUpdateSchema.safeParse({ ambientPreset: "ocean" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ ambientVolume: 2 }).success).toBe(false);
  });
});
