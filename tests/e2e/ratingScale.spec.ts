/**
 * tests/e2e/ratingScale.spec.ts
 *
 * Choosing a rating scale, end to end: the choice survives a reload, every
 * rating follows it, a rating entered on it is stored canonically, and other
 * people keep reading that same rating on their own scale.
 *
 * Acts as bob, the one seeded user who already has a rated show (80 of 100).
 */
import { expect, test } from "@playwright/test";
import { USERS, signIn } from "./helpers";

test.describe.configure({ mode: "serial" });

// Seasons, not series: calendar.spec.ts leaves bob with an unrated series row.
const BOB_LIST_URL = `/profile/${USERS.bob.username}?view=seasons`;
const BOB_ENTRY_URL = "/entry/ccccccc1-0000-0000-0000-000000000001";

test("switching scale re-reads existing ratings, and a new one is stored", async ({
  page,
}) => {
  await signIn(page, "bob");
  await page.goto(BOB_LIST_URL);
  await expect(page.getByText("8/10").first()).toBeVisible({ timeout: 15_000 });

  await page.goto("/settings?tab=preferences");
  const stars = page.getByRole("radio", { name: /^5 stars/ });
  const saved = page.waitForResponse(
    (res) =>
      res.url().includes("/rest/v1/profiles") &&
      res.request().method() === "PATCH"
  );
  await stars.click();
  expect((await saved).ok()).toBeTruthy();
  await expect(stars).toBeChecked();

  // A full load, so this reads the saved preference and not the cache.
  await page.goto(BOB_LIST_URL);
  await expect(page.getByText("4/5").first()).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: /edit/i }).first().click();
  const picker = page.getByRole("slider", { name: "Rating in stars" });
  await expect(picker).toHaveAttribute("aria-valuetext", "4 out of 5 stars");
  await picker.press("ArrowRight");
  await expect(picker).toHaveAttribute("aria-valuetext", "4.5 out of 5 stars");
  await page.getByRole("button", { name: /^save/i }).click();

  await expect(page.getByText("4.5/5").first()).toBeVisible({
    timeout: 15_000,
  });
});

test("a friend on the default scale reads the same rating out of 10", async ({
  page,
}) => {
  await signIn(page, "alice");
  await page.goto(BOB_ENTRY_URL);

  const take = page
    .locator("section")
    .filter({ has: page.getByRole("heading", { name: /take$/i }) });
  await expect(take).toContainText("9/10", { timeout: 15_000 });
});
