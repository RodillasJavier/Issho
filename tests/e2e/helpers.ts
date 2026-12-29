/**
 * tests/e2e/helpers.ts
 *
 * Shared fixtures for the E2E suite. The accounts and titles here must match
 * supabase/seed.sql — that file is the source of truth.
 */
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const PASSWORD = "TestPass1!";

export const USERS = {
  /** Friends with bob. Sees bob's activity, never carol's. */
  alice: { email: "alice@example.test", username: "alice" },
  bob: { email: "bob@example.test", username: "bob" },
  /** Friends with nobody — the "must not be visible" case. */
  carol: { email: "carol@example.test", username: "carol" },
} as const;

export const SEED = {
  seasonOne: "Test Series Season One",
  seasonTwo: "Test Series Season Two",
  film: "Standalone Film",
  seriesTitle: "Test Series",
  bobEntry: "Bob thinks season one holds up.",
  bobEntryId: "ccccccc1-0000-0000-0000-000000000001",
  carolEntry: "Carol on the standalone film. Alice must never see this.",
  manga: "Test Manga",
  manhwa: "Test Manhwa",
  bobMangaEntry: "Bob is reading the test manga.",
} as const;

/**
 * Flip between the two sites from the navbar wordmark, and wait until the
 * wordmark agrees. The choice is kept in localStorage, so it holds for the
 * rest of the page's browser context.
 */
export const switchSite = async (page: Page, site: "anime" | "manga") => {
  await page.getByRole("button", { name: /Switch site$/ }).click();
  await page
    .getByRole("menuitemradio", { name: new RegExp(`Issho\\.${site}`) })
    .click();
  await expect(
    page.getByRole("button", { name: `Issho ${site}. Switch site` })
  ).toBeVisible();
};

/**
 * Sign in through the real form, and wait until the app agrees.
 *
 * The signed-in feed it lands on asks AniList for the week's schedule, so
 * AniList is blocked for the whole context: its rate limit is shared by
 * everyone on the network. A spec that needs answers mocks them with
 * `page.route`, which takes precedence over this.
 */
export const signIn = async (page: Page, user: keyof typeof USERS) => {
  await page
    .context()
    .route("https://graphql.anilist.co/**", (route) => route.abort());
  await page.goto("/signin");
  await page.getByLabel("Email address").fill(USERS[user].email);
  // Exact: the reveal button's "Show password" aria-label matches otherwise.
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();

  // useRedirectIfAuthenticated bounces off /signin once the session lands.
  await expect(page).toHaveURL("/", { timeout: 15_000 });
};

/** Mailpit, the local stack's catch-all inbox (`[local_smtp]` in config.toml). */
const MAILPIT_URL = "http://127.0.0.1:54424";

type MailpitMessage = { Subject: string; HTML: string };

/**
 * The newest email sent to `to`, polling until GoTrue has handed it to
 * Mailpit. Each spec signs up a fresh address, so "newest" is unambiguous.
 */
export const latestEmailTo = async (
  request: APIRequestContext,
  to: string
): Promise<MailpitMessage> => {
  let id = "";
  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT_URL}/api/v1/search`, {
          params: { query: `to:"${to}"`, limit: 1 },
        });
        expect(res.ok(), `Mailpit search at ${MAILPIT_URL}`).toBeTruthy();
        const body = (await res.json()) as { messages: { ID: string }[] };
        id = body.messages[0]?.ID ?? "";
        return id;
      },
      { timeout: 15_000 }
    )
    .not.toBe("");

  const res = await request.get(`${MAILPIT_URL}/api/v1/message/${id}`);
  expect(res.ok(), `Mailpit message ${id}`).toBeTruthy();
  return (await res.json()) as MailpitMessage;
};
