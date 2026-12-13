import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { enterWorkspace, waitForToastsToClear } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
});

test("keeps the streak global while period and view change", async ({ page }) => {
  await page.goto("/stats", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "The work adds up." })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Streak" })).toBeVisible();
  await expect(page.getByText("All time", { exact: false }).first()).toBeVisible();

  const viewTabs = page.getByRole("tablist", { name: "Stats view" });
  await expect(viewTabs.getByRole("tab")).toHaveCount(3);
  await expect(viewTabs.getByRole("tab", { name: "Overview" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("region", { name: "Focus calendar" })).toBeVisible();

  await viewTabs.getByRole("tab", { name: "Trends" }).click();
  await expect(page).toHaveURL(/view=trends/);
  await expect(page.getByRole("img", { name: /Focus river/ })).toBeVisible();
  await expect(page.getByText("Streak history")).toBeVisible();
  await expect(page.getByRole("group", { name: "Focus period" })).toHaveCount(0);

  await viewTabs.getByRole("tab", { name: "Planning" }).click();
  await expect(page).toHaveURL(/view=planning/);
  await expect(page.getByRole("heading", { name: "Estimate accuracy" })).toBeVisible();

  const periodControls = page.getByRole("group", { name: "Planning period" });
  await periodControls.getByRole("button", { name: "Day" }).click();
  await expect(page).toHaveURL(/period=day/);
  await expect(periodControls.getByRole("button", { name: "Day" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(page.getByRole("heading", { name: "Streak" })).toBeVisible();
});

test("stats has no automatically detectable accessibility violations", async ({ page }) => {
  for (const view of ["overview", "trends", "planning"]) {
    await page.goto(`/stats?view=${view}`, { waitUntil: "networkidle" });
    await waitForToastsToClear(page);
    await expect(page.getByRole("heading", { name: "The work adds up." })).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations, `${view} view`).toEqual([]);
  }
});

test("calendar modes navigate periods: day click, week tiles, month tiles", async ({ page }) => {
  await page.goto("/stats", { waitUntil: "networkidle" });
  const calendar = page.getByRole("region", { name: "Focus calendar" });
  await expect(calendar).toBeVisible();

  // Default period is week -> quarter tiles render first.
  await expect(calendar.getByRole("button", { name: /~/ }).first()).toBeVisible();

  const modeGroup = calendar.getByRole("group", { name: "Calendar mode" });
  await modeGroup.getByRole("button", { name: "Day" }).click();
  // Regression: browsing back must work even with no sessions in earlier months.
  const prevMonth = calendar.getByRole("button", { name: "Previous month" });
  await expect(prevMonth).toBeEnabled();
  await prevMonth.click();
  await expect(calendar.getByRole("button", { name: /today$/ })).toHaveCount(0);
  await calendar.getByRole("button", { name: "Next month" }).click();
  const todayButton = calendar.getByRole("button", { name: /today$/ });
  await expect(todayButton).toBeVisible();
  await todayButton.click();
  await expect(page).toHaveURL(/period=day/);

  await modeGroup.getByRole("button", { name: "Month" }).click();
  const january = calendar.getByRole("button", { name: /January/ });
  await expect(january).toBeVisible();
  await january.click();
  await expect(page).toHaveURL(/period=month/);
});

test("falls back from legacy and invalid stats parameters", async ({ page }) => {
  await page.goto("/stats?range=today&date=not-a-date&view=unknown", {
    waitUntil: "networkidle",
  });

  await waitForToastsToClear(page);
  await expect(page.getByRole("heading", { name: "The work adds up." })).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Focus period" }).getByRole("button", { name: "Day" }),
  ).toHaveAttribute("aria-pressed", "true");
});
