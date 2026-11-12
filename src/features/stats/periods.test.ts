import { describe, expect, it } from "vitest";
import { parseStatsParams, resolveStatsPeriod, statsHref, statsViewHref } from "./periods";

describe("parseStatsParams", () => {
  it("defaults to the current week overview", () => {
    expect(parseStatsParams({})).toEqual({
      period: "week",
      view: "overview",
      requestedDateKey: null,
    });
  });

  it("maps legacy range params and ignores invalid dates", () => {
    expect(parseStatsParams({ range: "today", date: "2026-02-31" })).toMatchObject({
      period: "day",
      requestedDateKey: null,
    });
    expect(parseStatsParams({ range: "all", view: "trends" })).toMatchObject({
      period: "all",
      view: "trends",
    });
  });

  it("prefers explicit period params over legacy range params", () => {
    expect(parseStatsParams({ period: "month", range: "today" }).period).toBe("month");
    expect(parseStatsParams({ period: "nope", range: "today" }).period).toBe("day");
  });
});

describe("resolveStatsPeriod", () => {
  it("resolves a past day with a previous-day comparison", () => {
    const range = resolveStatsPeriod("day", "2026-11-07", "2026-11-08", 1);
    expect(range).toMatchObject({
      startKey: "2026-11-07",
      endKey: "2026-11-07",
      comparisonStartKey: "2026-11-06",
      comparisonEndKey: "2026-11-06",
      isCurrent: false,
      previousDateKey: "2026-11-06",
      nextDateKey: "2026-11-08",
    });
  });

  it("clamps future days to today", () => {
    const range = resolveStatsPeriod("day", "2026-12-01", "2026-11-08", 1);
    expect(range.startKey).toBe("2026-11-08");
    expect(range.nextDateKey).toBeNull();
    expect(range.isCurrent).toBe(true);
  });

  it("uses a same-point comparison for the current week", () => {
    const range = resolveStatsPeriod("week", null, "2026-11-05", 1);
    expect(range).toMatchObject({
      startKey: "2026-11-02",
      endKey: "2026-11-08",
      summaryEndKey: "2026-11-05",
      comparisonStartKey: "2026-10-26",
      comparisonEndKey: "2026-10-29",
      isCurrent: true,
      nextDateKey: null,
    });
  });

  it("uses a full previous-period comparison for a past week", () => {
    const range = resolveStatsPeriod("week", "2026-10-26", "2026-11-08", 1);
    expect(range).toMatchObject({
      startKey: "2026-10-26",
      endKey: "2026-11-01",
      summaryEndKey: "2026-11-01",
      comparisonStartKey: "2026-10-19",
      comparisonEndKey: "2026-10-25",
      nextDateKey: "2026-11-02",
    });
  });

  it("clamps the current month comparison to the same point", () => {
    const range = resolveStatsPeriod("month", null, "2026-03-10", 1);
    expect(range).toMatchObject({
      startKey: "2026-03-01",
      endKey: "2026-03-31",
      summaryEndKey: "2026-03-10",
      comparisonStartKey: "2026-02-01",
      comparisonEndKey: "2026-02-10",
      isCurrent: true,
    });
  });

  it("clamps the previous month comparison at month end", () => {
    const range = resolveStatsPeriod("month", null, "2026-03-31", 1);
    expect(range.comparisonStartKey).toBe("2026-02-01");
    expect(range.comparisonEndKey).toBe("2026-02-28");
  });

  it("has no range for all time", () => {
    const range = resolveStatsPeriod("all", "2026-11-08", "2026-11-08", 1);
    expect(range).toMatchObject({
      startKey: null,
      endKey: null,
      isCurrent: true,
      previousDateKey: null,
      nextDateKey: null,
    });
  });
});

describe("stats hrefs", () => {
  it("omits defaults and preserves non-default values", () => {
    expect(statsHref({})).toBe("/stats");
    expect(statsHref({ period: "day", view: "planning", dateKey: "2026-11-07" })).toBe(
      "/stats?view=planning&period=day&date=2026-11-07",
    );
    expect(statsHref({ period: "all", dateKey: "2026-11-07" })).toBe("/stats?period=all");
  });

  it("keeps the selected date when changing views", () => {
    const range = resolveStatsPeriod("day", "2026-11-07", "2026-11-08", 1);
    expect(statsViewHref("trends", range)).toBe("/stats?view=trends&period=day&date=2026-11-07");
  });
});
