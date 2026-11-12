import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await page.locator('a[href="/focus"]:visible').first().click();
  await expect(page.getByRole("heading", { name: "One thing at a time." })).toBeVisible();
});

test("starts, pauses, resumes, and resets a focus session", async ({ page }) => {
  const main = page.getByRole("main");

  await main.getByRole("button", { name: "Start focus", exact: true }).click();
  await expect(main.getByRole("button", { name: "Pause", exact: true })).toBeVisible();

  await page.waitForTimeout(1_200);
  await main.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(main.getByRole("button", { name: "Resume", exact: true })).toBeVisible();

  await main.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(main.getByRole("button", { name: "Pause", exact: true })).toBeVisible();

  await main.getByRole("button", { name: "Reset", exact: true }).click();
  const confirm = page.getByRole("dialog");
  await expect(confirm.getByText("Reset this session?")).toBeVisible();
  await confirm.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(main.getByRole("button", { name: "Start focus", exact: true })).toBeVisible();
});
