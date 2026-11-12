import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

let createdTitle: string | null = null;

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
  await page.goto("/tasks", { waitUntil: "networkidle" });
});

test.afterEach(async ({ page }) => {
  await page.goto("/focus", { waitUntil: "networkidle" });
  const main = page.getByRole("main");
  const reset = main.getByRole("button", { name: "Reset", exact: true });
  if (await reset.isVisible().catch(() => false)) {
    await reset.click();
    await page.getByRole("dialog").getByRole("button", { name: "Reset", exact: true }).click();
    await expect(main.getByRole("button", { name: "Start focus", exact: true })).toBeVisible();
  }

  if (createdTitle) {
    await page.goto("/tasks", { waitUntil: "networkidle" });
    const options = page.getByRole("button", { name: `Task options for ${createdTitle}` });
    if ((await options.count()) > 0) {
      await options.click();
      await page.getByRole("menuitem", { name: "Delete task" }).click();
      await page.getByRole("dialog").getByRole("button", { name: "Delete task" }).click();
      await expect(page.getByText(createdTitle, { exact: true })).toHaveCount(0);
    }
  }
});

test("checks subtasks from the focus screen and today", async ({ page }) => {
  const title = `E2E subtasks ${Date.now()}`;
  createdTitle = title;

  await page.getByRole("button", { name: "New task" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Title").fill(title);
  await dialog.getByRole("button", { name: "Add task" }).click();
  await expect(page.getByText("Task added")).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Task options for ${title}` }).click();
  await page.getByRole("menuitem", { name: "Edit task" }).click();
  await dialog.getByPlaceholder("Add a subtask").fill("Outline");
  await dialog.getByRole("button", { name: "Add subtask" }).click();
  await expect(dialog.getByText("Outline", { exact: true })).toBeVisible();
  await dialog.getByPlaceholder("Add a subtask").fill("Write draft");
  await dialog.getByRole("button", { name: "Add subtask" }).click();
  await expect(dialog.getByText("Write draft", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.getByText(title, { exact: true }).hover();
  await page.getByRole("button", { name: `Start focus on ${title}` }).click();
  await expect(page).toHaveURL(/\/focus$/);

  const outline = page.getByRole("checkbox", { name: /Outline/ });
  await expect(outline).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Write draft/ })).toBeVisible();
  await outline.click();
  await expect(outline).toBeChecked();

  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(axe.violations).toEqual([]);

  await page.getByRole("button", { name: "Edit task and subtasks" }).click();
  const editDialog = page.getByRole("dialog");
  await expect(editDialog.getByText("Edit task", { exact: true })).toBeVisible();
  await editDialog.getByRole("button", { name: "Cancel" }).click();

  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByRole("checkbox", { name: /Outline/ })).toBeChecked();

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("checkbox", { name: /Outline/ })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: /Write draft/ })).toBeVisible();
});
