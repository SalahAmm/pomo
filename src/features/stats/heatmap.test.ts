import { describe, expect, it } from "vitest";
import {
  bucketForDay,
  bucketForRatio,
  buildMonthGrid,
  buildQuarterWeeks,
  buildYearMonths,
  monthTotalSeconds,
  quarterOfKey,
} from "./heatmap";

const byKey = new Map<string, number>([
  ["2026-02-10", 3600],
  ["2026-02-11", 7200],
  ["2026-02-12", 10800],
  ["2026-12-13", 1800],
]);

describe("bucketForDay", () => {
  it("buckets by ratio to the daily goal", () => {
    expect(bucketForDay(0, 120)).toBe(0);
    expect(bucketForDay(1800, 120)).toBe(1); // 25% of 2h
    expect(bucketForDay(3600, 120)).toBe(2); // 50%
    expect(bucketForDay(7200, 120)).toBe(3); // 100%
    expect(bucketForDay(10800, 120)).toBe(4); // 150%
    expect(bucketForDay(999999, 120)).toBe(4);
  });

  it("falls back to absolute thresholds when the goal is off", () => {
    expect(bucketForDay(1800, 0)).toBe(1);
    expect(bucketForDay(5400, 0)).toBe(2);
    expect(bucketForDay(10800, 0)).toBe(3);
    expect(bucketForDay(18000, 0)).toBe(4);
  });
});

describe("buildMonthGrid", () => {
  it("aligns to Monday weeks with adjacent-month padding", () => {
    const weeks = buildMonthGrid("2026-02", 1, "2026-02-12", byKey, 120);
    expect(weeks.length).toBeGreaterThanOrEqual(5);
    for (const week of weeks) expect(week).toHaveLength(7);
    expect(weeks[0]![0]!.key).toBe("2026-01-26"); // Monday before Feb 1 (Sunday)
    expect(weeks[0]![0]!.inMonth).toBe(false);
    const feb10 = weeks.flat().find((c) => c.key === "2026-02-10")!;
    expect(feb10.bucket).toBe(2);
    expect(feb10.seconds).toBe(3600);
    const today = weeks.flat().find((c) => c.isToday)!;
    expect(today.key).toBe("2026-02-12");
    const future = weeks.flat().find((c) => c.key === "2026-02-20")!;
    expect(future.isFuture).toBe(true);
  });

  it("aligns to Sunday weeks when weekStartsOn is 0", () => {
    const weeks = buildMonthGrid("2026-02", 0, "2026-02-12", byKey, 120);
    expect(weeks[0]![0]!.key).toBe("2026-02-01"); // Feb 1 2026 is a Sunday
  });
});

describe("buildQuarterWeeks", () => {
  it("produces 13 Monday-aligned weeks with totals", () => {
    const weeks = buildQuarterWeeks(2026, 1, 1, "2026-02-12", byKey, 120);
    expect(weeks).toHaveLength(13);
    expect(weeks[0]!.startKey).toBe("2025-12-29"); // Monday on/before Jan 1 (Thursday)
    const withFeb = weeks.find((w) => w.startKey <= "2026-02-10" && w.endKey >= "2026-02-10")!;
    expect(withFeb.totalSeconds).toBe(3600 + 7200 + 10800);
    expect(weeks.find((w) => w.isCurrent)?.startKey).toBe("2026-02-09");
  });

  it("quarterOfKey maps months to quarters", () => {
    expect(quarterOfKey("2026-01-15")).toEqual({ year: 2026, quarter: 1 });
    expect(quarterOfKey("2026-12-13")).toEqual({ year: 2026, quarter: 4 });
  });
});

describe("buildYearMonths", () => {
  it("produces 12 tiles and prorates the current month goal", () => {
    const months = buildYearMonths(2026, "2026-12-13", byKey, 120);
    expect(months).toHaveLength(12);
    const dec = months[11]!;
    expect(dec.label).toBe("Dec");
    expect(dec.isCurrentMonth).toBe(true);
    // 1800s against a prorated goal of 13 days * 2h = 93600s -> bucket 1.
    expect(dec.totalSeconds).toBe(1800);
    expect(dec.bucket).toBe(bucketForRatio(1800, 120 * 60 * 13));
    const feb = months[1]!;
    expect(feb.totalSeconds).toBe(21600);
    expect(months[0]!.isFutureMonth).toBe(false);
  });

  it("marks future months of the current year", () => {
    const months = buildYearMonths(2026, "2026-02-12", byKey, 120);
    expect(months[11]!.isFutureMonth).toBe(true);
    expect(months[1]!.isCurrentMonth).toBe(true);
  });
});

describe("monthTotalSeconds", () => {
  it("sums only the month's days", () => {
    expect(monthTotalSeconds(byKey, "2026-02")).toBe(21600);
    expect(monthTotalSeconds(byKey, "2026-03")).toBe(0);
  });
});
