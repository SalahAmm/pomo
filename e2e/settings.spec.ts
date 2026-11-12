import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/settings", { waitUntil: "networkidle" });
});

test("persists the week start setting", async ({ page }) => {
  const trigger = page.locator("#settings-week-starts-on");
  await expect(trigger).toContainText("Monday");

  await trigger.click();
  await page.getByRole("option", { name: "Sunday" }).click();
  await expect(trigger).toContainText("Sunday");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator("#settings-week-starts-on")).toContainText("Sunday");

  await page.locator("#settings-week-starts-on").click();
  await page.getByRole("option", { name: "Monday" }).click();
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Settings saved")).toBeVisible();
  await expect(page.locator("#settings-week-starts-on")).toContainText("Monday");
});
