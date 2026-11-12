import { describe, expect, it } from "vitest";
import { parseQuickAdd } from "./quick-add-parser";

describe("parseQuickAdd", () => {
  it("parses a tilde estimate", () => {
    expect(parseQuickAdd("Write the launch brief ~3")).toEqual({
      title: "Write the launch brief",
      estimatedPomodoros: 3,
      projectName: null,
    });
  });

  it("parses a p-suffix estimate and a project token", () => {
    expect(parseQuickAdd("#Deep Review tokens 2p")).toEqual({
      title: "Review tokens",
      estimatedPomodoros: 2,
      projectName: "Deep",
    });
  });

  it("parses est: and keeps the last estimate", () => {
    expect(parseQuickAdd("Plan sprint est:2 ~4")).toEqual({
      title: "Plan sprint",
      estimatedPomodoros: 4,
      projectName: null,
    });
  });

  it("clamps estimates to the supported range", () => {
    expect(parseQuickAdd("Read ~25")?.estimatedPomodoros).toBe(20);
    expect(parseQuickAdd("Read ~0")?.estimatedPomodoros).toBe(0);
  });

  it("returns null when only tokens were typed", () => {
    expect(parseQuickAdd("~3 #Deep")).toBeNull();
    expect(parseQuickAdd("   ")).toBeNull();
  });

  it("does not treat an embedded number as an estimate", () => {
    expect(parseQuickAdd("Version3p release")?.estimatedPomodoros).toBe(0);
    expect(parseQuickAdd("Version3p release")?.title).toBe("Version3p release");
  });
});
