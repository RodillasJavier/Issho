/**
 * src/utils/franchise.ts
 *
 * Client-side grouping of anime rows by franchise_key for the display layer.
 */
import type { Anime, UserAnimeEntry } from "../types/database.types";
import { animeDetailPath } from "./anime";

// #region Types
export interface FranchiseGroup {
  /** Stable grouping key: franchise_key, else anilist_id, else the row uuid */
  groupKey: string;
  /** The shared franchise_key when the group is a real franchise */
  franchiseKey: number | null;
  title: string;
  members: Anime[];
}

export interface UserFranchiseGroup {
  groupKey: string;
  franchiseKey: number | null;
  title: string;
  entries: UserAnimeEntry[];
}
// #endregion Types

/**
 * Generate a stable grouping key for an anime row. Franchise groups are keyed
 * by franchise_key, else by anilist_id, else by the row uuid. This ensures
 * that legacy or manually-added anime without a franchise_key stay as
 * singleton groups, while all members of a franchise share the same group key.
 *
 * @param anime - The anime row to generate a group key for.
 * @returns A stable grouping key for the anime row.
 */
const animeGroupKey = (anime: Anime): string =>
  anime.franchise_key != null
    ? `f:${anime.franchise_key}`
    : anime.anilist_id != null
      ? `a:${anime.anilist_id}`
      : anime.id;

/**
 * Formats a show's main seasons come in: broadcast, short-episode, and
 * streaming-first. Keep in step with the `franchises` view, which picks its
 * title and art by the same rule in SQL.
 */
const MAIN_SEASON_FORMATS = new Set(["TV", "TV_SHORT", "ONA"]);

const isMainSeason = (anime: Anime): boolean =>
  anime.format != null && MAIN_SEASON_FORMATS.has(anime.format);

/**
 * Release order. Within a year, main seasons come before their specials and
 * films, and TV before the rest, since a same-year ONA is usually a promo
 * short. Then shorter names first, so a base season precedes its "Part 2".
 *
 * @param a - The first anime entry to compare.
 * @param b - The second anime entry to compare.
 * @returns The comparison result.
 */
export const byYear = (a: Anime, b: Anime): number =>
  (a.year ?? 9999) - (b.year ?? 9999) ||
  Number(isMainSeason(b)) - Number(isMainSeason(a)) ||
  Number(b.format === "TV") - Number(a.format === "TV") ||
  a.name.length - b.name.length ||
  a.name.localeCompare(b.name);

/** Members in order of how well they represent the series, best first. */
const byLead = (members: (Anime | undefined)[]): Anime[] =>
  members
    .filter((anime): anime is Anime => anime != null)
    .sort(
      (a, b) =>
        Number(isMainSeason(b)) - Number(isMainSeason(a)) || byYear(a, b)
    );

/**
 * The member that stands for the whole series wherever it is named or
 * pictured: its earliest main season, or its earliest member of any format
 * when it has none. Deliberately not the chain root that `franchise_key`
 * points at — that is a stable key, but often a prequel OVA or film
 * ("Attack on Titan: No Regrets").
 *
 * @param members the franchise's members, in any order
 */
export const franchiseLeadMember = (
  members: (Anime | undefined)[]
): Anime | undefined => byLead(members)[0];

/** A series' headline: its lead member's name. Display-only, never stored. */
export const franchiseDisplayTitle = (
  members: (Anime | undefined)[]
): string | null => franchiseLeadMember(members)?.name ?? null;

/**
 * The series-level description, poster and wide art. Each comes from the lead
 * member, or from the next best member that has one, as in the `franchises`
 * view; a series with no banner at all falls back to its poster.
 *
 * @param members the franchise's members, in any order
 */
export const franchiseHero = (
  members: Anime[]
): {
  description: string | null;
  coverUrl: string | null;
  bannerUrl: string | null;
} => {
  const ranked = byLead(members);
  const best = (
    field: "description" | "cover_image_url" | "banner_image_url"
  ) => ranked.find((anime) => anime[field])?.[field] ?? null;

  const coverUrl = best("cover_image_url");
  return {
    description: best("description"),
    coverUrl,
    bannerUrl: best("banner_image_url") ?? coverUrl,
  };
};

/**
 * Where a franchise group opens: multi-member series their series page,
 * standalone titles (every manga included) their own detail page. Shared by every card and search row
 * that links a group, so they can't disagree about the destination.
 */
export const groupHref = (group: FranchiseGroup): string =>
  group.members.length > 1 && group.franchiseKey != null
    ? `/series/${group.franchiseKey}`
    : animeDetailPath(group.members[0]);

/** A group's headline: the series title, or a standalone title's own name. */
export const groupTitle = (group: FranchiseGroup): string =>
  group.members.length > 1 ? group.title : group.members[0].name;

/**
 * Human-readable release year span for a franchise, e.g. "2013" or
 * "2013–2023". Returns null when no member has a known year.
 */
export const yearRangeLabel = (years: number[]): string | null => {
  if (years.length === 0) return null;
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max ? `${min}` : `${min}–${max}`;
};

/**
 * Shared grouping engine behind `groupAnimeByFranchise` and
 * `groupUserEntriesByFranchise`: buckets items by franchise group key,
 * preserving first-appearance order, then sorts each bucket by release year
 * and derives its display title.
 */
const groupByFranchise = <T, G extends { title: string }>(
  items: T[],
  getAnime: (item: T) => Anime | undefined,
  fallbackKey: (item: T) => string,
  createGroup: (key: string, anime: Anime | undefined, item: T) => G,
  pushItem: (group: G, item: T) => void,
  sortGroup: (group: G) => void,
  titleOf: (group: G) => string | null
): G[] => {
  const groups = new Map<string, G>();

  for (const item of items) {
    const anime = getAnime(item);
    const key = anime ? animeGroupKey(anime) : fallbackKey(item);
    const existing = groups.get(key);
    if (existing) {
      pushItem(existing, item);
    } else {
      groups.set(key, createGroup(key, anime, item));
    }
  }

  for (const group of groups.values()) {
    sortGroup(group);
    group.title = titleOf(group) ?? group.title;
  }

  return [...groups.values()];
};

/**
 * Group anime rows by franchise. Rows without a franchise_key (legacy or
 * manual entries) stay as singleton groups.
 *
 * @param animeList anime rows in display order
 * @returns groups in order of each group's first appearance
 */
export const groupAnimeByFranchise = (animeList: Anime[]): FranchiseGroup[] =>
  groupByFranchise(
    animeList,
    (anime) => anime,
    (anime) => anime.id,
    (key, _anime, anime) => ({
      groupKey: key,
      franchiseKey: anime.franchise_key,
      title: anime.franchise_title ?? anime.name,
      members: [anime],
    }),
    (group, anime) => group.members.push(anime),
    (group) => group.members.sort(byYear),
    (group) => franchiseDisplayTitle(group.members)
  );

/**
 * Group a user's list entries by their anime's franchise, preserving the
 * incoming order of first appearance.
 *
 * @param entries user_anime_entries rows with anime joined
 * @returns groups in order of each group's first appearance
 */
export const groupUserEntriesByFranchise = (
  entries: UserAnimeEntry[]
): UserFranchiseGroup[] =>
  groupByFranchise(
    entries,
    (entry) => entry.anime,
    (entry) => entry.anime_id,
    (key, anime, entry) => ({
      groupKey: key,
      franchiseKey: anime?.franchise_key ?? null,
      title: anime?.franchise_title ?? anime?.name ?? "Unknown Anime",
      entries: [entry],
    }),
    (group, entry) => group.entries.push(entry),
    (group) =>
      group.entries.sort((a, b) =>
        a.anime && b.anime ? byYear(a.anime, b.anime) : 0
      ),
    (group) => franchiseDisplayTitle(group.entries.map((entry) => entry.anime))
  );
