/**
 * src/services/anilistApi.test.ts
 *
 * The client's own request budget (AniList charges per page and allows 30
 * points a minute), and the paging and adult filtering behind the calendar.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchMock =
  vi.fn<(url: string, init: RequestInit) => Promise<Response>>();

const respond = (data: unknown) =>
  new Response(JSON.stringify({ data }), { status: 200 });

const queryOf = (call: number): string =>
  JSON.parse(fetchMock.mock.calls[call][1].body as string).query;

/** The budget is module state, so each test gets a fresh copy of the client. */
const loadClient = () => {
  vi.resetModules();
  return import("./anilistApi");
};

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.useFakeTimers({ now: new Date("2026-12-22T12:00:00Z") });
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  };
});

describe("request budget", () => {
  it("sends a burst straight away, then refuses until the minute frees up", async () => {
    fetchMock.mockImplementation(async () => respond({}));
    const { anilist, AniListRateLimitError } = await loadClient();

    await Promise.all(Array.from({ length: 28 }, () => anilist("{ x }", {})));
    expect(fetchMock).toHaveBeenCalledTimes(28);

    vi.advanceTimersByTime(20_000);
    const refused = await anilist("{ x }", {}).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(AniListRateLimitError);
    expect(refused).toHaveProperty("retryAfterSec", 40);
    expect(fetchMock).toHaveBeenCalledTimes(28);

    vi.advanceTimersByTime(40_000);
    await anilist("{ x }", {});
    expect(fetchMock).toHaveBeenCalledTimes(29);
  });

  it("counts a call's cost, and waits for enough of it to free up", async () => {
    fetchMock.mockImplementation(async () => respond({}));
    const { anilist } = await loadClient();

    await anilist("{ x }", {}, 1);
    vi.advanceTimersByTime(10_000);
    await anilist("{ x }", {}, 26);

    // 27 spent. Three more needs the 26, not just the 1 that expires first.
    const refused = await anilist("{ x }", {}, 3).catch(
      (error: unknown) => error
    );
    expect(refused).toHaveProperty("retryAfterSec", 60);
    // A single point still fits.
    await anilist("{ x }", {}, 1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("holds every caller back once AniList itself says to wait", async () => {
    fetchMock.mockResolvedValueOnce(
      new Response(null, { status: 429, headers: { "Retry-After": "30" } })
    );
    const { anilist, AniListRateLimitError } = await loadClient();
    await anilist("{ x }", {}).catch(() => {});

    vi.advanceTimersByTime(10_000);
    const refused = await anilist("{ y }", {}).catch((error: unknown) => error);
    expect(refused).toBeInstanceOf(AniListRateLimitError);
    expect(refused).toHaveProperty("retryAfterSec", 20);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("is waited out by withRetry", async () => {
    fetchMock.mockImplementation(async () => respond({ ok: true }));
    const { anilist, withRetry } = await loadClient();
    await anilist("{ x }", {}, 28);

    const result = withRetry(() => anilist("{ x }", {}));
    await vi.advanceTimersByTimeAsync(59_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(result).resolves.toEqual({ ok: true });
  });
});

const episode = (id: number, isAdult = false) => ({
  id,
  airingAt: id,
  episode: 1,
  media: { id, isAdult },
});

describe("fetchAiringSchedule", () => {
  it("asks for three pages at once and drops adult titles", async () => {
    fetchMock.mockResolvedValue(
      respond({
        p1: {
          pageInfo: { hasNextPage: true },
          airingSchedules: [episode(1), episode(2, true)],
        },
        p2: {
          pageInfo: { hasNextPage: false },
          airingSchedules: [episode(3)],
        },
        p3: { pageInfo: { hasNextPage: false }, airingSchedules: [] },
      })
    );
    const { fetchAiringSchedule } = await loadClient();

    const result = await fetchAiringSchedule(100, 200);
    expect(result.map(({ id }) => id)).toEqual([1, 3]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // AniList's bounds are exclusive; ours includes the start.
    const { variables } = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(variables).toEqual({ after: 99, before: 200 });
    // A unique order, or same-time episodes could straddle two pages.
    expect(queryOf(0)).toContain("sort: [TIME, ID]");
  });

  it("keeps going, a page at a time, while there are more", async () => {
    const page = (id: number, hasNextPage: boolean) => ({
      pageInfo: { hasNextPage },
      airingSchedules: [episode(id)],
    });
    fetchMock
      .mockResolvedValueOnce(
        respond({ p1: page(1, true), p2: page(2, true), p3: page(3, true) })
      )
      .mockResolvedValueOnce(respond({ p4: page(4, true) }))
      .mockResolvedValueOnce(respond({ p5: page(5, false) }));
    const { fetchAiringSchedule } = await loadClient();

    const result = await fetchAiringSchedule(0, 10);
    expect(result.map(({ id }) => id)).toEqual([1, 2, 3, 4, 5]);
    expect(queryOf(1)).toContain("p4: Page(page: 4");
    expect(queryOf(1)).not.toContain("p3:");
  });

  it("stops at a sane number of pages if AniList never says it's done", async () => {
    fetchMock.mockImplementation(async (_url, init) => {
      const { query } = JSON.parse(init.body as string);
      const pages = [...query.matchAll(/(p\d+): Page/g)].map(([, alias]) => [
        alias,
        { pageInfo: { hasNextPage: true }, airingSchedules: [] },
      ]);
      return respond(Object.fromEntries(pages));
    });
    const { fetchAiringSchedule } = await loadClient();

    await fetchAiringSchedule(0, 10);
    expect(fetchMock).toHaveBeenCalledTimes(8);
  });
});

describe("fetchSeason", () => {
  it("merges the season's pages", async () => {
    const page = (id: number) => ({
      pageInfo: { hasNextPage: false },
      media: [{ id }],
    });
    fetchMock.mockResolvedValue(
      respond({ p1: page(1), p2: page(2), p3: page(3) })
    );
    const { fetchSeason } = await loadClient();

    const result = await fetchSeason("FALL", 2026);
    expect(result.map(({ id }) => id)).toEqual([1, 2, 3]);
    expect(queryOf(0)).toContain("isAdult: false");
  });
});
