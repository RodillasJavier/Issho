/**
 * tests/e2e/calendar.spec.ts
 *
 * The airing calendar (#75) against the real list and RLS, with AniList
 * mocked: its schedule changes by the hour and its rate limit is shared by
 * everyone on the network. Any other AniList request fails the test.
 *
 * Acts as bob, whose seeded list has season one of the test series completed
 * and nothing for season two — the "new season of a show you follow" case.
 */
import { expect, test, type Page } from "@playwright/test";
import { SEED, signIn } from "./helpers";

const SEASON_TWO_ID = "aaaaaaaa-0000-0000-0000-000000000002";

const media = (id: number, romaji: string) => ({
  id,
  format: "TV",
  title: { romaji, english: null },
  coverImage: { large: null },
  episodes: 12,
  status: "RELEASING",
  averageScore: 80,
  popularity: 1,
  trending: 100_000 - id,
  isAdult: false,
  nextAiringEpisode: null,
  relations: { edges: [] },
});

/** The week the schedule test looks at: June 1st 2026 is a Monday. */
const WEEK_START = new Date(2026, 5, 1).getTime() / 1000;

/**
 * Answers the calendar's two queries; returns how many times it was asked.
 * `testWeek` counts WEEK_START's week alone, since the feed asks for the
 * current one.
 */
const mockAniList = async (page: Page) => {
  const requests = { week: 0, testWeek: 0, season: 0 };
  await page.route("https://graphql.anilist.co/**", async (route) => {
    const { query, variables } = route.request().postDataJSON();
    const done = { hasNextPage: false };
    if (query.includes("airingSchedules")) {
      requests.week += 1;
      if (variables.after + 1 === WEEK_START) requests.testWeek += 1;
      // Noon on the first and second days of whichever week was asked for.
      const noon = variables.after + 1 + 12 * 3600;
      const airingSchedules = [
        { id: 1, airingAt: noon, episode: 4, media: media(102, "Season Two") },
        { id: 2, airingAt: noon, episode: 9, media: media(9001, "Unfollowed") },
        {
          id: 3,
          airingAt: noon + 24 * 3600,
          episode: 5,
          media: media(9002, "Tuesday Show"),
        },
      ];
      await route.fulfill({
        json: {
          data: {
            p1: { pageInfo: done, airingSchedules },
            p2: { pageInfo: done, airingSchedules: [] },
            p3: { pageInfo: done, airingSchedules: [] },
          },
        },
      });
    } else if (query.includes("seasonYear")) {
      requests.season += 1;
      const titles = Array.from({ length: 24 }, (_, index) =>
        media(index === 23 ? 102 : 9100 + index, `Lineup ${index + 1}`)
      ).map((item, index) => ({ ...item, trending: 100 - index }));
      await route.fulfill({
        json: {
          data: {
            p1: { pageInfo: done, media: titles },
            p2: { pageInfo: done, media: [] },
            p3: { pageInfo: done, media: [] },
          },
        },
      });
    } else {
      await route.abort();
    }
  });
  return requests;
};

test("a signed-out visitor is asked to sign in, and AniList isn't called", async ({
  page,
}) => {
  const requests = await mockAniList(page);
  await page.goto("/");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Browse" })
    .click();
  await page.getByRole("link", { name: "Airing calendar" }).click();

  await expect(page).toHaveURL("/calendar");
  await expect(page.getByText("Sign in to see what's airing")).toBeVisible();
  expect(requests).toEqual({ week: 0, testWeek: 0, season: 0 });
});

test("the week shows followed shows, sets a status, and survives Back", async ({
  page,
}) => {
  const requests = await mockAniList(page);
  await signIn(page, "bob");
  // A Monday, so the first day of the mocked week.
  await page.goto("/calendar?day=2026-06-01");

  const rows = page.getByRole("article");
  await expect(rows).toHaveCount(2);

  // Season two isn't on bob's list, but he finished season one.
  await page.getByRole("tab", { name: "My shows" }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByText("1 of 2 episodes")).toBeVisible();

  await page
    .getByRole("button", { name: "Add Season Two to your list" })
    .click();
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  const status = page.getByRole("button", { name: /^Season Two: Watching/ });
  await expect(status).toBeVisible();

  // The title leads to its Issho page, and Back to the same day and filter.
  await page.getByRole("link", { name: "Season Two" }).click();
  await expect(page).toHaveURL(`/anime/${SEASON_TWO_ID}`);
  await expect(page.getByText(SEED.seasonTwo).first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL("/calendar?day=2026-06-01&show=mine");
  await expect(status).toBeVisible();

  // Picking the current status again takes it off the list.
  await status.click();
  await page.getByRole("button", { name: "Watching", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Add Season Two to your list" })
  ).toBeVisible();

  // The same week the whole time, so one request covered all of it.
  expect(requests.testWeek).toBe(1);
});

test("the feed charts the week's followed shows and leads to the calendar", async ({
  page,
}) => {
  await mockAniList(page);
  await signIn(page, "bob");

  // Season two airs once in any mocked week, and bob finished season one.
  const card = page.getByRole("link", { name: /Airing calendar/ });
  await expect(card).toContainText("1 episode this week");
  await card.click();
  await expect(page).toHaveURL("/calendar");
});

test("the season lineup keeps its filters and page through Back", async ({
  page,
}) => {
  await mockAniList(page);
  await signIn(page, "bob");
  await page.goto("/calendar");
  await page
    .getByRole("group", { name: "Calendar view" })
    .getByRole("button", { name: "Season" })
    .click();
  // Not the season it already is: the current one stays out of the URL.
  const month = new Date().getMonth();
  const other = month >= 3 && month <= 5 ? "Fall" : "Spring";
  await page.getByRole("tab", { name: other }).click();
  await page.getByRole("button", { name: "Previous year" }).click();
  await expect(page.getByText("24 titles")).toBeVisible();

  await page
    .getByRole("navigation", { name: "Top pagination" })
    .getByRole("button", { name: "Next page" })
    .click();
  await expect(page.getByRole("article")).toHaveCount(4);

  await page.getByRole("link", { name: "Lineup 24" }).click();
  await expect(page).toHaveURL(`/anime/${SEASON_TWO_ID}`);
  await page.goBack();
  await expect(page).toHaveURL(
    new RegExp(`view=season&season=${other.toUpperCase()}&year=\\d{4}&page=2$`)
  );
  await expect(page.getByRole("article")).toHaveCount(4);
});
