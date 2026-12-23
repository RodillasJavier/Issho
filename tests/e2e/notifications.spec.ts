/**
 * tests/e2e/notifications.spec.ts
 *
 * A like travels the whole way: a database trigger writes the notification,
 * RLS hands it to exactly one person, and the navbar bell shows it. The RLS
 * suite proves each half; this proves they meet, through two browser
 * sessions.
 */
import { expect, test } from "@playwright/test";
import { SEED, signIn } from "./helpers";

test("a like reaches the entry's author through the bell", async ({
  browser,
}) => {
  const aliceCtx = await browser.newContext();
  const bobCtx = await browser.newContext();
  const alice = await aliceCtx.newPage();
  const bob = await bobCtx.newPage();

  try {
    // Alice, Bob's friend, agrees with his review.
    await signIn(alice, "alice");
    await alice.goto(`/entry/${SEED.bobEntryId}`);
    await alice.getByRole("button", { name: /^Agree, 0/ }).click();
    await expect(alice.getByRole("button", { name: /^Agree, 1/ })).toBeVisible({
      timeout: 10_000,
    });

    // Bob's bell carries the unread count.
    await signIn(bob, "bob");
    const unreadBell = bob.getByRole("button", {
      name: "Notifications, 1 unread",
    });
    await expect(unreadBell).toBeVisible({ timeout: 10_000 });

    // The dropdown names who did what, and leads to the entry.
    await unreadBell.click();
    const panel = bob.getByRole("dialog", { name: "Notifications" });
    const row = panel.getByRole("link", {
      name: new RegExp(`alice liked your review of ${SEED.seasonOne}`),
    });
    await expect(row).toBeVisible();
    await row.click();
    await expect(bob).toHaveURL(`/entry/${SEED.bobEntryId}`);

    // Clicking it marked it read: the badge is gone and stays gone.
    const readBell = bob.getByRole("button", {
      name: "Notifications",
      exact: true,
    });
    await expect(readBell).toBeVisible();
    await bob.reload();
    await expect(readBell).toBeVisible({ timeout: 10_000 });

    // And nobody else was told.
    await expect(
      alice.getByRole("button", { name: "Notifications", exact: true })
    ).toBeVisible();
  } finally {
    await aliceCtx.close();
    await bobCtx.close();
  }
});

test("the bell is not offered to signed-out visitors", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Sign In", exact: true })
  ).toBeVisible();
  // Neither form of it: the desktop button nor the phone link.
  await expect(page.getByLabel(/^Notifications/)).toHaveCount(0);

  // The page itself sends them to sign in.
  await page.goto("/notifications");
  await expect(page).toHaveURL("/signin");
});
