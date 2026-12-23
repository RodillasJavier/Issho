/**
 * tests/e2e/manga.spec.ts
 *
 * Issho's two sites (#26). Manga shares the `anime` table, so what separates
 * the anime site from the manga site is the mode chosen from the wordmark —
 * these check that the whole app really follows it: feed, catalog, detail
 * pages, the profile list, and the logged-out public feed (the one place the
 * split is done in SQL).
 *
 * Adds to carol's list, like lists.spec, but only ever a manga — which the
 * anime site doesn't show, so the two files don't depend on each other's
 * order.
 */
import { expect, test } from "@playwright/test";
import { SEED, USERS, signIn, switchSite } from "./helpers";

const MANGA_ID = "dddddddd-0000-0000-0000-000000000001";
const MANHWA_ID = "dddddddd-0000-0000-0000-000000000002";

test("the wordmark flips the feed between the two sites, and remembers", async ({
  page,
}) => {
  await signIn(page, "alice");

  // A first visit is the anime site: Bob's anime post, not his manga one.
  await expect(
    page.getByRole("button", { name: "Issho anime. Switch site" })
  ).toBeVisible();
  await expect(page.getByText(SEED.bobEntry).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(SEED.bobMangaEntry)).toHaveCount(0);

  await switchSite(page, "manga");
  await expect(page.getByText(SEED.bobMangaEntry).first()).toBeVisible();
  await expect(page.getByText(SEED.bobEntry)).toHaveCount(0);
  // Switching from the feed stays on the feed.
  await expect(page).toHaveURL(/\/(\?.*)?$/);

  // Saved on the device: a hard reload comes back to the manga site.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Issho manga. Switch site" })
  ).toBeVisible();
  await expect(page.getByText(SEED.bobMangaEntry).first()).toBeVisible({
    timeout: 15_000,
  });
});

test("the catalog shows only the current site's titles", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByText(SEED.film).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(SEED.manga)).toHaveCount(0);

  await switchSite(page, "manga");
  await expect(page.getByText(SEED.manga).first()).toBeVisible();
  await expect(page.getByText(SEED.manhwa).first()).toBeVisible();
  await expect(page.getByText(SEED.film)).toHaveCount(0);
  await expect(page.getByText(SEED.seriesTitle)).toHaveCount(0);

  // A manga card links to the manga's own page.
  await expect(
    page.locator(`a[href="/manga/${MANHWA_ID}"]`).first()
  ).toBeVisible();
});

test("opening a manga link switches to the manga site", async ({ page }) => {
  await signIn(page, "alice");
  await expect(
    page.getByRole("button", { name: "Issho anime. Switch site" })
  ).toBeVisible();

  // The old-style prefix still resolves, and lands on the canonical one.
  await page.goto(`/anime/${MANGA_ID}`);
  await expect(page).toHaveURL(new RegExp(`/manga/${MANGA_ID}$`), {
    timeout: 15_000,
  });
  await expect(page.getByText(SEED.manga).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Issho manga. Switch site" })
  ).toBeVisible();

  // Flipping back from a title's own page goes home rather than leaving a
  // manga on screen under the anime wordmark.
  await switchSite(page, "anime");
  await expect(page).toHaveURL(/\/$/);
});

test("adds a manga as Reading, and only the manga site's profile shows it", async ({
  page,
}) => {
  await signIn(page, "carol");
  await page.goto(`/manga/${MANGA_ID}`);
  await expect(page.getByText(SEED.manga).first()).toBeVisible({
    timeout: 15_000,
  });

  await page.getByRole("button", { name: "+ Add to list" }).click();
  // The stored status is `watching`; a manga never says so.
  await expect(
    page.getByRole("button", { name: "Watching", exact: true })
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Reading", exact: true }).click();
  await expect(page.getByRole("button", { name: "+ Add to list" })).toHaveCount(
    0,
    { timeout: 15_000 }
  );

  // No series level for a manga: it is flat.
  await expect(
    page.getByRole("button", { name: "+ Track whole series" })
  ).toHaveCount(0);

  const mangaCard = page.locator(`a[href="/manga/${MANGA_ID}"]`);

  await page.goto(`/profile/${USERS.carol.username}`);
  await expect(page.getByRole("heading", { name: "Manga List" })).toBeVisible({
    timeout: 15_000,
  });
  await expect(mangaCard.first()).toBeVisible();
  await expect(page.getByText(/^reading$/i).first()).toBeVisible();
  // The series/seasons toggle is an anime idea.
  await expect(page.getByRole("group", { name: "List view" })).toHaveCount(0);

  await switchSite(page, "anime");
  await expect(page.getByRole("heading", { name: "Anime List" })).toBeVisible();
  await expect(mangaCard).toHaveCount(0);
});

test("the logged-out public feed is split per site too", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Public feed", { exact: true })).toBeVisible();

  await expect(page.getByText(SEED.carolEntry).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(SEED.bobMangaEntry)).toHaveCount(0);

  await switchSite(page, "manga");
  await expect(page.getByText(SEED.bobMangaEntry).first()).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByText(SEED.carolEntry)).toHaveCount(0);
  // Still de-identified on this site.
  await expect(page.getByText(USERS.bob.username, { exact: true })).toHaveCount(
    0
  );
});
