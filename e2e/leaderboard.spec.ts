import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { enterWorkspace, waitForToastsToClear } from "./helpers";

test.beforeEach(async ({ page }) => {
  await enterWorkspace(page);
});

test("shows the live board with you and the bots, and opens a bot account", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "Race the day." })).toBeVisible();
  await expect(page.getByText("of 31")).toBeVisible();
  // Default filter is your tier (Bronze on a fresh install) — widen to Everyone for Maya.
  await page.getByRole("button", { name: "Everyone" }).click();
  await page.getByRole("button", { name: "Week" }).click();
  await expect(page.getByRole("button", { name: "Week" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Today" }).click();
  await expect(page.getByRole("button", { name: /Maya Chen/ })).toBeVisible();
  await expect(page.getByText("Maya Chen", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: /Maya Chen/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Maya Chen" })).toBeVisible();
  await expect(dialog.getByText("Daily average")).toBeVisible();
  await expect(dialog.getByText("Last 14 days")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("leaderboard is reachable from the sidebar and Today race card", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByText("Today's race")).toBeVisible();
  await page.getByRole("link", { name: /View leaderboard/ }).click();
  await expect(page).toHaveURL(/\/leaderboard$/);
  await expect(page.getByRole("heading", { name: "Race the day." })).toBeVisible();
});

test("squad group page has its own board and member cards", async ({ page }) => {
  await page.goto("/leaderboard/groups/bronze", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "Bronze", exact: true })).toBeVisible();
  await expect(page.getByText(/Requires 0h lifetime focus/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Mei Lin/ }).first()).toBeVisible();
  await expect(page.getByText(/\d+h lifetime/).first()).toBeVisible();
});

test("locked tier groups show their requirement", async ({ page }) => {
  await page.goto("/leaderboard/groups/legend-club", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Legend Club", exact: true })).toBeVisible();
  await expect(page.getByText(/Requires 300h lifetime focus/)).toBeVisible();
  await expect(page.getByText(/300h to go|to go/).first()).toBeVisible();
});

test("squad cards link to group pages", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });
  const bronzeCard = page.getByRole("link", { name: /Open Bronze group/ }).first();
  await expect(bronzeCard).toBeVisible();
  await bronzeCard.click();
  await expect(page).toHaveURL(/\/leaderboard\/groups\/bronze$/);
  await expect(page.getByRole("heading", { name: "Bronze", exact: true })).toBeVisible();
});

test("groups tab lists tiers with requirements", async ({ page }) => {
  await page.goto("/leaderboard/groups", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Your people, your tier." })).toBeVisible();
  await expect(page.getByText("Requires 300h lifetime focus").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Legend Club" })).toBeVisible();
});

test("leaderboard has no automatically detectable accessibility violations", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });
  await waitForToastsToClear(page);
  await expect(page.getByRole("heading", { name: "Race the day." })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(results.violations).toEqual([]);

  await page.goto("/leaderboard/groups/bronze", { waitUntil: "networkidle" });
  await waitForToastsToClear(page);
  await expect(page.getByRole("heading", { name: "Bronze", exact: true })).toBeVisible();
  const groupResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(groupResults.violations).toEqual([]);

  await page.goto("/leaderboard/groups", { waitUntil: "networkidle" });
  await waitForToastsToClear(page);
  await expect(page.getByRole("heading", { name: "Your people, your tier." })).toBeVisible();
  const groupsResults = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(groupsResults.violations).toEqual([]);
});

test("weekly league table shows standings and copies the week result", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/leaderboard/groups/bronze", { waitUntil: "networkidle" });

  const league = page.getByRole("region", { name: "Weekly league standings" });
  await expect(league).toBeVisible();
  await expect(league.getByText("Weekly league · Bronze")).toBeVisible();
  await expect(league.getByText(/pts$/).first()).toBeVisible();

  await page.getByRole("button", { name: "Copy week result to clipboard" }).click();
  await expect(page.getByText("Week result copied")).toBeVisible();

  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Pomo weekly league (Bronze)");
  expect(copied).toContain("pts");
});
