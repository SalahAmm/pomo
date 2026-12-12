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

test("shows projects in the sidebar at a short window height", async ({ page }) => {
  // The default Electron window is 800px tall, so its content area is only
  // ~760px; the sidebar's fixed sections used to squeeze the projects list
  // out of view at this height.
  await page.setViewportSize({ width: 1280, height: 760 });
  const name = `E2E project ${Date.now()}`;

  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill(name);
  await dialog.getByRole("button", { name: "Create project" }).click();
  await expect(page.getByText("Project created")).toBeVisible();

  const link = page.getByRole("link", { name });
  await expect(link).toBeVisible();
  const box = await link.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y + box!.height).toBeLessThanOrEqual(760);

  await link.click();
  await expect(page).toHaveURL(/[?&]project=/);
  await expect(page.getByRole("heading", { name: `${name}.` })).toBeVisible();
});

test("mobile viewport shows project chips that filter tasks", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tasks", { waitUntil: "networkidle" });

  const chips = page.getByRole("navigation", { name: "Projects" });
  await expect(chips).toBeVisible();
  await chips.getByRole("link", { name: /Deep Work/ }).click();
  await expect(page).toHaveURL(/project=/);
  await expect(page.getByRole("heading", { name: "Deep Work." })).toBeVisible();
  await expect(page.getByText("Draft the launch brief")).toBeVisible();

  await chips.getByRole("link", { name: "Inbox" }).click();
  await expect(page).toHaveURL(/project=inbox/);
  await expect(page.getByRole("heading", { name: "Inbox." })).toBeVisible();
});
