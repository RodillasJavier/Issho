/**
 * tests/e2e/feed.spec.ts
 *
 * The home feed's cards/list toggle (#65): the layout lives in `?view=`, so
 * Back from an entry returns to it, and the last choice is remembered when
 * the feed is opened fresh without one.
 */
import { expect, test } from "@playwright/test";
import { SEED, signIn } from "./helpers";

test("the feed's layout survives Back and a fresh visit", async ({ page }) => {
  await signIn(page, "alice");

  const toggle = page.getByRole("group", { name: "Feed view" });
  const cards = toggle.getByRole("button", { name: "Cards" });
  const list = toggle.getByRole("button", { name: "List" });
  await expect(cards).toHaveAttribute("aria-pressed", "true");

  await list.click();
  await expect(page).toHaveURL(/[?&]view=list/);
  await expect(list).toHaveAttribute("aria-pressed", "true");

  // A list row leads with the anime's title and links to the entry.
  const row = page
    .getByRole("link")
    .filter({ hasText: SEED.bobEntry })
    .filter({ hasText: SEED.seasonOne })
    .last();
  await row.click();
  await expect(page).toHaveURL(/\/entry\//);

  await page.goBack();
  await expect(page).toHaveURL(/[?&]view=list/);
  await expect(list).toHaveAttribute("aria-pressed", "true");

  // No `?view=` at all: the remembered choice applies.
  await page.goto("/");
  await expect(list).toHaveAttribute("aria-pressed", "true");

  // Back to the default, which is written as an absent param.
  await cards.click();
  await expect(cards).toHaveAttribute("aria-pressed", "true");
  await expect(page).not.toHaveURL(/[?&]view=/);
});
