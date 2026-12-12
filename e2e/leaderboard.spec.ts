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
  await expect(page.getByRole("button", { name: /Maya Chen/ })).toBeVisible();
  await expect(page.getByText("Maya Chen", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: /Maya Chen/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Maya Chen" })).toBeVisible();
  await expect(dialog.getByText("7-day average")).toBeVisible();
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

test("squad group page has its own board and chat, and a bot replies to you", async ({ page }) => {
  await page.goto("/leaderboard/groups/bronze", { waitUntil: "networkidle" });

  await expect(page.getByRole("heading", { name: "Bronze", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Mei Lin/ }).first()).toBeVisible();

  const chatLog = page.getByRole("log", { name: "Bronze chat messages" });
  await expect(chatLog).toBeVisible();
  const beforeCount = await chatLog.locator("li").count();

  await page.getByLabel("Message Bronze chat").fill("hello squad, I'm tired today");
  await page.getByRole("button", { name: "Send message to Bronze chat" }).click();

  await expect(page.getByText("hello squad, I'm tired today")).toBeVisible();
  await expect
    .poll(async () => chatLog.locator("li").count(), { timeout: 15000 })
    .toBeGreaterThan(beforeCount + 1);
});

test("locked tier groups show their requirement and are read-only", async ({ page }) => {
  await page.goto("/leaderboard/groups/legend-club", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Legend Club", exact: true })).toBeVisible();
  await expect(page.getByText(/Requires 300h lifetime focus/)).toBeVisible();
  await expect(page.getByText(/Reach 300h lifetime focus to post/)).toBeVisible();
});

test("adding a friend and DMing them works from the Groups tab", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: /Maya Chen/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Add friend" }).click();
  await expect(page.getByRole("button", { name: /Friends — tap to remove/ })).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/leaderboard/groups", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Your people, your tier." })).toBeVisible();
  await page
    .getByRole("button", { name: /Maya Chen/ })
    .first()
    .click();

  const dmLog = page.getByRole("log", { name: "Maya Chen messages" });
  await expect(dmLog).toBeVisible();
  const beforeCount = await dmLog.locator("li").count();
  await page.getByLabel("Message Maya Chen").fill("hi Maya, anatomy exam soon, I'm stressed");
  await page.getByRole("button", { name: "Send message to Maya Chen" }).click();
  await expect(page.getByText("hi Maya, anatomy exam soon, I'm stressed")).toBeVisible();
  await expect
    .poll(async () => dmLog.locator("li").count(), { timeout: 15000 })
    .toBeGreaterThan(beforeCount + 1);
});

test("global chat is present on the leaderboard", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Global chat" })).toBeVisible();
  await expect(page.getByLabel("Message Global chat")).toBeVisible();
});

test("squad cards link to group pages", async ({ page }) => {
  await page.goto("/leaderboard", { waitUntil: "networkidle" });
  const bronzeCard = page.getByRole("link", { name: /Open Bronze group/ }).first();
  await expect(bronzeCard).toBeVisible();
  await bronzeCard.click();
  await expect(page).toHaveURL(/\/leaderboard\/groups\/bronze$/);
  await expect(page.getByRole("heading", { name: "Bronze", exact: true })).toBeVisible();
});

test("AI settings section renders with model status", async ({ page }) => {
  await page.goto("/settings", { waitUntil: "networkidle" });
  await expect(page.getByText("Bot minds (AI)")).toBeVisible();
  await expect(page.getByRole("switch", { name: "Local AI chat" })).toBeVisible();
  await expect(page.getByText(/Not downloaded yet|Downloaded|Downloading/)).toBeVisible();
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
});
