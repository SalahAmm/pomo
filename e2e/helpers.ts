import { expect, type Page } from "@playwright/test";

export async function enterWorkspace(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  const start = page.getByRole("button", { name: "Start with examples" });
  if ((await start.count()) > 0) {
    await start.click();
    await expect(page.getByText("Example workspace ready")).toBeVisible({
      timeout: 15_000,
    });
  }
}

export async function waitForToastsToClear(page: Page) {
  await page
    .locator("[data-sonner-toast]")
    .first()
    .waitFor({ state: "hidden", timeout: 8_000 })
    .catch(() => {});
}
