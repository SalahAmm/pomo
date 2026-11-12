import { describe, expect, it } from "vitest";
import { formatHoursShort } from "./format";

describe("formatHoursShort", () => {
  it("formats sub-hour durations in minutes", () => {
    expect(formatHoursShort(0)).toBe("0m");
    expect(formatHoursShort(30)).toBe("<1m");
    expect(formatHoursShort(35 * 60)).toBe("35m");
  });

  it("formats hours with one decimal only when needed", () => {
    expect(formatHoursShort(3600)).toBe("1h");
    expect(formatHoursShort(90 * 60)).toBe("1.5h");
    expect(formatHoursShort(125 * 60)).toBe("2.1h");
  });

  it("rounds minutes into the next hour cleanly", () => {
    expect(formatHoursShort(59 * 60 + 40)).toBe("1h");
  });
});
