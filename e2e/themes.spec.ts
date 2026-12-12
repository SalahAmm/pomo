import { expect, test } from "@playwright/test";
import { enterWorkspace } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
});

test("switches palettes across dark and light themes and persists", async ({ page }) => {
  const html = page.locator("html");

  await page.getByRole("button", { name: "Change theme" }).click();
  await page.getByRole("menuitem", { name: "Midnight Ocean" }).click();
  await expect(html).toHaveAttribute("data-palette", "ocean");
  await expect(html).toHaveClass(/dark/);

  await page.getByRole("button", { name: "Change theme" }).click();
  await page.getByRole("menuitem", { name: "Sand" }).click();
  await expect(html).toHaveAttribute("data-palette", "forest");
  await expect(html).not.toHaveClass(/dark/);

  await page.reload({ waitUntil: "networkidle" });
  await expect(html).toHaveAttribute("data-palette", "forest");
  await expect(html).not.toHaveClass(/dark/);

  await page.getByRole("button", { name: "Change theme" }).click();
  await page.getByRole("menuitem", { name: "Obsidian" }).click();
  await expect(html).toHaveClass(/dark/);
  await expect.poll(() => html.getAttribute("data-palette")).toBeNull();
});
