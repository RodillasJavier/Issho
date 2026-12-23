/**
 * src/services/anilistApi.ts
 *
 * Client for interacting with the AniList GraphQL API.
 * Documentation: https://docs.anilist.co/
 */
const ANILIST_ENDPOINT = "https://graphql.anilist.co";
// AniList currently allows 30 points a minute per visitor (90 when it isn't
// degraded) and charges per `Page`, not per request: three aliased pages in
// one query cost 3. Stay just under the lower figure.
const BUDGET_WINDOW_MS = 60_000;
const BUDGET_POINTS = 28;
/** AniList's own cap on `perPage`. */
const MAX_PER_PAGE = 50;
/** Backstop so a `hasNextPage` that never turns false can't loop forever. */
const MAX_PAGES = 10;

/** When each point of the current window was spent, oldest first. */
let spent: number[] = [];
/** End of the wait AniList asked for with its last 429. */
let blockedUntil = 0;

// #region Types
export type MediaRelationType =
  | "ADAPTATION"
  | "PREQUEL"
  | "SEQUEL"
  | "PARENT"
  | "SIDE_STORY"
  | "CHARACTER"
  | "SUMMARY"
  | "ALTERNATIVE"
  | "SPIN_OFF"
  | "OTHER"
  | "SOURCE"
  | "COMPILATION"
  | "CONTAINS";

/** AniList's own media type — distinct from Issho's lower-case MediaType. */
export type AniListMediaType = "ANIME" | "MANGA";

/**
 * What the manga site searches for. NOVEL (light novels) is the third print
 * format and is deliberately left out; manhwa and manhua are MANGA with a
 * different country of origin, so they come along.
 */
export const MANGA_FORMATS = ["MANGA", "ONE_SHOT"] as const;

export interface AniListRelationNode {
  id: number;
  idMal: number | null;
  type: string;
  format: string | null;
  title: {
    romaji: string | null;
    english: string | null;
  };
}

export interface AniListMedia {
  id: number;
  idMal: number | null;
  type: string;
  format: string | null;
  title: {
    romaji: string | null;
    english: string | null;
    native: string | null;
  };
  description: string | null;
  coverImage: {
    extraLarge: string | null;
    large: string | null;
  };
  bannerImage: string | null;
  episodes: number | null;
  chapters: number | null;
  volumes: number | null;
  countryOfOrigin: string | null;
  genres: string[];
  status: string | null;
  seasonYear: number | null;
  startDate: { year: number | null };
  siteUrl: string;
  isAdult: boolean;
  relations: {
    edges: Array<{
      relationType: MediaRelationType;
      node: AniListRelationNode;
    }>;
  };
}

export type AniListSeason = "WINTER" | "SPRING" | "SUMMER" | "FALL";

/** The light shape the calendar lists: no description, genres or banner. */
export interface AniListCalendarMedia {
  id: number;
  format: string | null;
  title: {
    romaji: string | null;
    english: string | null;
  };
  coverImage: {
    large: string | null;
  };
  episodes: number | null;
  status: string | null;
  averageScore: number | null;
  popularity: number | null;
  trending: number | null;
  isAdult: boolean;
  nextAiringEpisode: { airingAt: number; episode: number } | null;
}

/** One episode on the airing schedule. `airingAt` is in epoch seconds. */
export interface AniListAiringEpisode {
  id: number;
  airingAt: number;
  episode: number;
  media: AniListCalendarMedia & {
    relations: {
      edges: Array<{
        relationType: MediaRelationType;
        node: { id: number };
      }>;
    };
  };
}

/** AniList returned 403 — the API is temporarily disabled under load */
export class AniListDisabledError extends Error {
  constructor() {
    super("AniList API is temporarily unavailable");
    this.name = "AniListDisabledError";
  }
}

/**
 * Out of AniList requests for now: either it returned 429, or this client's
 * own budget is spent and sending would earn one. Retry after `retryAfterSec`.
 */
export class AniListRateLimitError extends Error {
  retryAfterSec: number;

  constructor(retryAfterSec: number) {
    super("AniList rate limit reached");
    this.name = "AniListRateLimitError";
    this.retryAfterSec = retryAfterSec;
  }
}
// #endregion Types

// #region Queries
const CORE_FRAGMENT = `
fragment Core on Media {
  id
  idMal
  type
  format
  title { romaji english native }
  description(asHtml: false)
  coverImage { extraLarge large }
  bannerImage
  episodes
  chapters
  volumes
  countryOfOrigin
  genres
  status
  seasonYear
  startDate { year }
  siteUrl
  isAdult
  relations {
    edges {
      relationType
      node { id idMal type format title { romaji english } }
    }
  }
}`;

const BY_ID_QUERY = `
query ById($id: Int, $type: MediaType) { Media(id: $id, type: $type) { ...Core } }
${CORE_FRAGMENT}`;

const BY_MAL_QUERY = `
query ByMal($malId: Int) { Media(idMal: $malId, type: ANIME) { ...Core } }
${CORE_FRAGMENT}`;

const SEARCH_QUERY = `
query Search($search: String, $perPage: Int, $type: MediaType, $formats: [MediaFormat]) {
  Page(page: 1, perPage: $perPage) {
    media(search: $search, type: $type, format_in: $formats, isAdult: false, sort: SEARCH_MATCH) {
      ...Core
    }
  }
}
${CORE_FRAGMENT}`;

const CALENDAR_FRAGMENT = `
fragment Calendar on Media {
  id
  format
  title { romaji english }
  coverImage { large }
  episodes
  status
  averageScore
  popularity
  trending
  isAdult
  nextAiringEpisode { airingAt episode }
}`;

// airingAt_greater / airingAt_lesser are both exclusive. ID breaks ties: many
// episodes share a time, and pages could otherwise repeat or skip one.
const SCHEDULE_SELECTION = `
airingSchedules(airingAt_greater: $after, airingAt_lesser: $before, sort: [TIME, ID]) {
  id
  airingAt
  episode
  media {
    ...Calendar
    relations { edges { relationType node { id } } }
  }
}`;

const SEASON_SELECTION = `
media(type: ANIME, isAdult: false, season: $season, seasonYear: $year, sort: ID) {
  ...Calendar
}`;
// #endregion Queries

// #region Fetch Helpers

/**
 * Spend `cost` points of the rolling one-minute budget, or throw
 * `AniListRateLimitError` with how long until there's room. Failing rather
 * than waiting here keeps one behaviour for "too many requests": `withRetry`
 * sleeps it out, and queries can tell the viewer why they're waiting.
 */
const spendBudget = (cost: number) => {
  const now = Date.now();
  spent = spent.filter((at) => now - at < BUDGET_WINDOW_MS);

  const excess = spent.length + cost - BUDGET_POINTS;
  const roomAt = excess > 0 ? spent[excess - 1] + BUDGET_WINDOW_MS : now;
  const waitMs = Math.max(roomAt, blockedUntil) - now;
  if (waitMs > 0) throw new AniListRateLimitError(Math.ceil(waitMs / 1000));

  for (let point = 0; point < cost; point += 1) spent.push(now);
};

/**
 * POST a GraphQL query to AniList, within the request budget
 *
 * @param query GraphQL query string
 * @param variables Query variables
 * @param cost Points AniList charges for it: one per `Page`/`Media` it asks for
 * @returns Promise resolving to the `data` payload
 */
export const anilist = async <T>(
  query: string,
  variables: Record<string, unknown>,
  cost: number = 1
): Promise<T> => {
  spendBudget(cost);
  const response = await fetch(ANILIST_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables }),
  });

  if (response.status === 429) {
    const retry = Number(response.headers.get("Retry-After") ?? "60");
    // Holds back every other caller too, not just the one that hit it.
    blockedUntil = Date.now() + retry * 1000;
    throw new AniListRateLimitError(retry);
  }
  if (response.status === 403) {
    throw new AniListDisabledError();
  }
  // A missing entry comes back as HTTP 404 with a "Not Found." GraphQL error
  // and a null Media in `data` — surface that as data, not as a failure
  if (!response.ok && response.status !== 404) {
    throw new Error(`AniList API error: ${response.status}`);
  }

  const json = (await response.json()) as {
    data?: T;
    errors?: { message: string }[];
  };
  if (json.data) {
    return json.data;
  }
  if (json.errors?.length) {
    throw new Error(`AniList GraphQL: ${json.errors[0].message}`);
  }
  throw new Error("AniList returned an empty response");
};

/**
 * Retry wrapper: sleeps out rate limits and retries.
 * AniListDisabledError (403 outage) is NOT retried — it bubbles to the caller.
 */
export const withRetry = async <T>(fn: () => Promise<T>): Promise<T> => {
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      if (e instanceof AniListRateLimitError) {
        await new Promise((resolve) =>
          setTimeout(resolve, e.retryAfterSec * 1000)
        );
        continue;
      }
      throw e;
    }
  }
};

/**
 * Fetch every page of a paginated selection. The first `initialPages` go in
 * one aliased request (the usual size, so the common case is one round trip);
 * any after that are fetched one at a time while there are more.
 *
 * Goes by `hasNextPage`: `pageInfo.total` isn't reliable.
 *
 * @param declarations GraphQL variable declarations, e.g. "$year: Int"
 * @param selection What to select inside each `Page`
 * @param variables Values for the declared variables
 * @param initialPages How many pages to ask for up front
 * @returns the pages' contents, in order
 */
const fetchPages = async <T>(
  declarations: string,
  selection: string,
  variables: Record<string, unknown>,
  initialPages: number
): Promise<T[]> => {
  type Page = T & { pageInfo: { hasNextPage: boolean } };
  const pages: Page[] = [];

  const fetchNext = async (count: number) => {
    const aliases = Array.from({ length: count }, (_, index) => {
      const page = pages.length + index + 1;
      return `p${page}: Page(page: ${page}, perPage: ${MAX_PER_PAGE}) {
  pageInfo { hasNextPage }
  ${selection}
}`;
    });
    const data = await anilist<Record<string, Page>>(
      `query (${declarations}) {\n${aliases.join("\n")}\n}\n${CALENDAR_FRAGMENT}`,
      variables,
      count
    );
    for (let index = 0; index < count; index += 1) {
      pages.push(data[`p${pages.length + 1}`]);
    }
  };

  await fetchNext(initialPages);
  while (
    pages[pages.length - 1].pageInfo.hasNextPage &&
    pages.length < MAX_PAGES
  ) {
    // Waits out a rate limit here, rather than paying for every page again.
    await withRetry(() => fetchNext(1));
  }
  return pages;
};

// #endregion Fetch Helpers

// #region API Functions

/**
 * Search one media type by query string (adult content excluded). A manga
 * search is narrowed to MANGA_FORMATS; an anime search takes every format.
 *
 * @param query - Search term
 * @param type - Which AniList media type to search
 * @param perPage - Results to return (default 10)
 * @returns Promise resolving to matching media
 */
export const searchMedia = async (
  query: string,
  type: AniListMediaType,
  perPage: number = 10
): Promise<AniListMedia[]> => {
  const data = await anilist<{ Page: { media: AniListMedia[] } }>(
    SEARCH_QUERY,
    {
      search: query,
      perPage,
      type,
      // Omitted (not null) for anime, so the argument isn't sent at all
      formats: type === "MANGA" ? MANGA_FORMATS : undefined,
    }
  );
  return data.Page.media;
};

/**
 * Get a media entry by AniList ID, whichever type it is. Anime and manga share
 * one id space, so the id alone identifies it; the caller reads `type` off the
 * result.
 *
 * @param anilistId - AniList media ID
 * @param type - Pin the lookup to one type (a mismatch then comes back null)
 * @returns Promise resolving to the media, or null if not found
 */
export const getMediaById = async (
  anilistId: number,
  type?: AniListMediaType
): Promise<AniListMedia | null> => {
  const data = await anilist<{ Media: AniListMedia | null }>(BY_ID_QUERY, {
    id: anilistId,
    type,
  });
  return data.Media;
};

/**
 * Get anime details by AniList ID. Pinned to ANIME: the franchise walk follows
 * relation edges by id and must never land on a manga.
 *
 * @param anilistId - AniList media ID
 * @returns Promise resolving to the media, or null if not found
 */
export const getAnimeById = (anilistId: number): Promise<AniListMedia | null> =>
  getMediaById(anilistId, "ANIME");

/**
 * Get anime details by MyAnimeList ID (for migrating legacy rows)
 *
 * @param malId - MyAnimeList ID
 * @returns Promise resolving to the media, or null if AniList has no counterpart
 */
export const getAnimeByMalId = async (
  malId: number
): Promise<AniListMedia | null> => {
  const data = await anilist<{ Media: AniListMedia | null }>(BY_MAL_QUERY, {
    malId,
  });
  return data.Media;
};

/**
 * Every episode airing in a time range, soonest first. Adult titles are
 * dropped here because the schedule query has no filter for them.
 *
 * @param from Start of the range in epoch seconds, inclusive
 * @param to End of the range in epoch seconds, exclusive
 */
export const fetchAiringSchedule = async (
  from: number,
  to: number
): Promise<AniListAiringEpisode[]> => {
  const pages = await fetchPages<{ airingSchedules: AniListAiringEpisode[] }>(
    "$after: Int, $before: Int",
    SCHEDULE_SELECTION,
    { after: from - 1, before: to },
    3
  );
  return pages
    .flatMap((page) => page.airingSchedules)
    .filter((episode) => !episode.media.isAdult);
};

/**
 * Every title that premieres in a season (adult content excluded), unsorted.
 *
 * @param season Season of the year
 * @param year Four-digit year
 */
export const fetchSeason = async (
  season: AniListSeason,
  year: number
): Promise<AniListCalendarMedia[]> => {
  const pages = await fetchPages<{ media: AniListCalendarMedia[] }>(
    "$season: MediaSeason, $year: Int",
    SEASON_SELECTION,
    { season, year },
    3
  );
  return pages.flatMap((page) => page.media);
};

// #endregion API Functions
