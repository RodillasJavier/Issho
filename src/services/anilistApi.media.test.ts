/**
 * src/services/anilistApi.media.test.ts
 *
 * What actually goes over the wire to AniList for each site's search. The
 * adult filter and the manga format list are both part of the query itself,
 * so a regression here changes what the catalog can contain.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeMedia } from "../test/factories";
import { getAnimeById, getMediaById, searchMedia } from "./anilistApi";

const fetchMock = vi.fn();

const respondWith = (data: unknown) =>
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    headers: new Headers(),
    json: async () => ({ data }),
  });

const sentBody = () =>
  JSON.parse(fetchMock.mock.calls.at(-1)![1].body as string) as {
    query: string;
    variables: Record<string, unknown>;
  };

/** The client spaces its requests out; don't make the suite wait for real. */
const settle = async <T>(request: Promise<T>): Promise<T> => {
  await vi.runAllTimersAsync();
  return request;
};

describe("anilistApi", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers({ toFake: ["setTimeout"] });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("searches manga as MANGA, limited to manga and one-shots", async () => {
    respondWith({ Page: { media: [makeMedia({ id: 1, type: "MANGA" })] } });

    const results = await settle(searchMedia("vagabond", "MANGA", 20));

    expect(results.map((media) => media.id)).toEqual([1]);
    expect(sentBody().variables).toEqual({
      search: "vagabond",
      perPage: 20,
      type: "MANGA",
      // No NOVEL: light novels are not part of the manga site.
      formats: ["MANGA", "ONE_SHOT"],
    });
  });

  it("searches anime as ANIME with no format restriction", async () => {
    respondWith({ Page: { media: [] } });

    await settle(searchMedia("frieren", "ANIME"));

    const { variables } = sentBody();
    expect(variables.type).toBe("ANIME");
    expect(variables).not.toHaveProperty("formats");
  });

  it("filters adult titles in the search query itself, for both sites", async () => {
    respondWith({ Page: { media: [] } });

    await settle(searchMedia("x", "MANGA"));

    const { query } = sentBody();
    expect(query).toMatch(/isAdult:\s*false/);
    expect(query).toMatch(/type:\s*\$type/);
    expect(query).toMatch(/format_in:\s*\$formats/);
    // Never a hard-coded type again: that is what made the app anime-only.
    expect(query).not.toMatch(/type:\s*ANIME/);
  });

  it("looks a title up by id alone, whichever type it is", async () => {
    respondWith({ Media: makeMedia({ id: 30002, type: "MANGA" }) });

    const media = await settle(getMediaById(30002));

    expect(media?.type).toBe("MANGA");
    expect(sentBody().variables).toEqual({ id: 30002 });
  });

  it("pins the franchise walk's lookups to ANIME", async () => {
    respondWith({ Media: null });

    expect(await settle(getAnimeById(30002))).toBeNull();
    expect(sentBody().variables).toEqual({ id: 30002, type: "ANIME" });
  });

  it("asks for the print fields the manga site shows", async () => {
    respondWith({ Media: null });

    await settle(getMediaById(1));

    const { query } = sentBody();
    for (const field of ["chapters", "volumes", "countryOfOrigin"]) {
      expect(query).toContain(field);
    }
  });
});
