import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/tasks", { waitUntil: "networkidle" });
});

test("creates, edits, and deletes a task", async ({ page }) => {
  const title = `E2E task ${Date.now()}`;
  const editedTitle = `${title} edited`;

  await page.getByRole("button", { name: "New task" }).first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Title")).toHaveValue("");
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByLabel("Estimate").fill("2");
  await dialog.getByRole("button", { name: "Today" }).click();
  await dialog.getByLabel("Time").fill("14:30");
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Task added")).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText("Today · 14:30")).toBeVisible();

  await page.getByRole("button", { name: `Task options for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Edit task" }).click();
  await expect(dialog.getByLabel("Title")).toHaveValue(title);
  await expect(dialog.getByLabel("Estimate")).toHaveValue("2");
  await expect(dialog.getByLabel("Time")).toHaveValue("14:30");
  await dialog.getByLabel("Title").fill(editedTitle);
  await dialog.getByLabel("Time").fill("09:15");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Task updated")).toBeVisible();
  await expect(page.getByText(editedTitle, { exact: true })).toBeVisible();
  await expect(page.getByText("Today · 09:15")).toBeVisible();

  await page.getByRole("button", { name: `Task options for ${editedTitle}` }).click();
  await page.getByRole("menuitem", { name: "Delete task" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
  await expect(page.getByText(editedTitle, { exact: true })).toHaveCount(0);
});
