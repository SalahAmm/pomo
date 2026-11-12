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
});
