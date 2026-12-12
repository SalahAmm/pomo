import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

test("mini-timer renders bare timer chrome and starts a session", async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/mini-timer");

  await expect(page.getByRole("progressbar", { name: "Time remaining" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start focus", exact: true })).toBeVisible();
  // Bare mode: no app shell navigation.
  await expect(page.locator('a[href="/tasks"]:visible')).toHaveCount(0);

  await page.getByRole("button", { name: "Start focus", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Skip session" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reset session" })).toBeVisible();

  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();

  // Leave the shared workspace idle for other specs.
  await page.getByRole("button", { name: "Reset session" }).click();
  await expect(page.getByRole("button", { name: "Start focus", exact: true })).toBeVisible();
});

test("mini settings popover toggles the task name", async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/mini-timer");

  const taskText = page.getByText("No task linked");
  await expect(taskText).toBeVisible();

  await page.getByRole("button", { name: "Mini timer settings" }).click();
  await expect(page.getByText("Window size")).toBeVisible();
  await page.getByRole("switch", { name: "Task name" }).click();
  await expect(taskText).toBeHidden();

  // Restore the default for other specs/runs.
  await page.getByRole("switch", { name: "Task name" }).click();
  await expect(taskText).toBeVisible();
});

test("settings exposes pop-out display and ambience controls", async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/settings");

  await expect(page.getByText("Mini window size")).toBeVisible();
  await expect(page.getByRole("button", { name: "Compact", exact: true })).toBeVisible();
  await expect(page.getByText("Ambience", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Ambience preset")).toBeVisible();
  await expect(page.getByLabel("Ambience volume")).toBeVisible();
});
