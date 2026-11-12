import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { enterWorkspace, waitForToastsToClear } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
});

test("navigates between the primary views", async ({ page }) => {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.locator('a[href="/tasks"]:visible').first().click();
  await expect(page).toHaveURL(/\/tasks$/);
  await expect(page.getByRole("heading", { name: "Tasks." })).toBeVisible();

  await page.locator('a[href="/focus"]:visible').first().click();
  await expect(page).toHaveURL(/\/focus$/);
  await expect(page.getByRole("heading", { name: "One thing at a time." })).toBeVisible();

  await page.locator('a[href="/stats"]:visible').first().click();
  await expect(page).toHaveURL(/\/stats$/);
  await expect(page.getByRole("heading", { name: "The work adds up." })).toBeVisible();

  await page.locator('a[href="/settings"]:visible').first().click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("heading", { name: "Make it yours." })).toBeVisible();
});

test("today has no automatically detectable accessibility violations", async ({ page }) => {
  await waitForToastsToClear(page);
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});
