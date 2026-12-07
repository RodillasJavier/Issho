/**
 * src/utils/searchSuggestions.ts
 *
 * Pure builders for the navbar search's dropdown rows (desktop dropdown and
 * mobile sheet): titles, meta lines, match highlighting, and the "Buzzing in
 * your circle" ranking. Kept free of React so they're unit-testable.
 */
import { formatRelativeTime } from "./formatRelativeTime";
import {
  groupHref,
  groupTitle,
  yearRangeLabel,
  type FranchiseGroup,
} from "./franchise";
import { anilistDisplayTitle } from "../api/animeMapping";
import { formatLabel } from "../constants/animeFormat";
import type { AniListMedia } from "../services/anilistApi";
import type { Anime, AnimeStatus, Entry } from "../types/database.types";

// #region Types
interface SuggestionBase {
  /** Unique across every row in the panel — also the DOM id suffix. */
  id: string;
  title: string;
  meta: string;
  coverUrl: string | null;
}

/** A title Issho already has: opens its series or anime page. */
export interface LocalSuggestion extends SuggestionBase {
  kind: "local";
  href: string;
  status: AnimeStatus | null;
}

/** Something friends posted about recently (empty-query state only). */
export interface BuzzSuggestion extends SuggestionBase {
  kind: "buzz";
  href: string;
  status: AnimeStatus | null;
}

/** An AniList hit Issho doesn't have yet: opening it imports it first. */
export interface RemoteSuggestion extends SuggestionBase {
  kind: "remote";
  media: AniListMedia;
}

export interface SeeAllSuggestion {
  kind: "seeAll";
  id: string;
  href: string;
}

export type SearchSuggestion =
  | LocalSuggestion
  | BuzzSuggestion
  | RemoteSuggestion
  | SeeAllSuggestion;
// #endregion Types

const episodesLabel = (episodes: number | null | undefined): string | null =>
  episodes ? `${episodes} ${episodes === 1 ? "ep" : "eps"}` : null;

const joinMeta = (parts: (string | number | null | undefined)[]): string =>
  parts.filter((part) => part != null && part !== "").join(" · ");

/** DOM id of a row, for the search input's aria-activedescendant. */
export const suggestionDomId = (
  listboxId: string,
  suggestion: SearchSuggestion
): string => `${listboxId}-${suggestion.id}`;

/** `/search?q=…` — the full results page for a term. */
export const searchHref = (query: string): string =>
  `/search?${new URLSearchParams({ q: query.trim() }).toString()}`;

export const localSuggestion = (
  group: FranchiseGroup,
  status: AnimeStatus | null
): LocalSuggestion => {
  const lead = group.members[0];
  const isSeries = group.members.length > 1;
  const years = group.members
    .map((anime) => anime.year)
    .filter((year): year is number => year != null);

  return {
    kind: "local",
    id: `local-${group.groupKey}`,
    href: groupHref(group),
    title: groupTitle(group),
    meta: isSeries
      ? joinMeta([
          "Series",
          `${group.members.length} entries`,
          yearRangeLabel(years),
        ])
      : joinMeta([
          formatLabel(lead.format),
          lead.year,
          episodesLabel(lead.episode_count),
        ]),
    coverUrl: lead.cover_image_url,
    status,
  };
};

export const remoteSuggestion = (media: AniListMedia): RemoteSuggestion => {
  const title = anilistDisplayTitle(media) ?? "Unknown anime";
  const altTitle =
    media.title.romaji && media.title.romaji !== title
      ? media.title.romaji
      : null;
  return {
    kind: "remote",
    id: `remote-${media.id}`,
    media,
    title,
    meta: joinMeta([
      formatLabel(media.format),
      media.seasonYear ?? media.startDate.year,
      episodesLabel(media.episodes),
      altTitle,
    ]),
    coverUrl: media.coverImage.large,
  };
};

/**
 * Split `text` around the first case-insensitive occurrence of `query`, for
 * rendering the match in the accent colour. `hit` is empty when the title
 * didn't match (a description, genre, or AniList alternate-title hit).
 */
export const splitMatch = (
  text: string,
  query: string
): { before: string; hit: string; after: string } => {
  const needle = query.trim().toLowerCase();
  const index = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (index === -1) return { before: text, hit: "", after: "" };
  return {
    before: text.slice(0, index),
    hit: text.slice(index, index + needle.length),
    after: text.slice(index + needle.length),
  };
};

/** What `describe` resolves an entry's anime to for a buzz row. */
export interface BuzzTarget {
  title: string;
  href: string;
  coverUrl: string | null;
  status: AnimeStatus | null;
}

/** "42m ago", "yesterday", "Jul 14" — mid-sentence casing for a relative time. */
const relativePhrase = (isoDate: string): string => {
  const label = formatRelativeTime(isoDate);
  return label === "Yesterday" || label === "Just now"
    ? label.toLowerCase()
    : label;
};

const BUZZ_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/**
 * What friends have been posting about: the viewer's friends' entries from
 * the last two weeks, one row per show (seasons of a franchise count
 * together), ranked by how many friends posted, then by recency. The
 * viewer's own posts don't count — it's *their circle* buzzing.
 *
 * @param entries the viewer-scoped feed (already RLS-limited to friends + self)
 * @param viewerId the signed-in viewer
 * @param describe title, link, art and the viewer's own status for the show
 *   an entry's anime belongs to (the caller knows the franchise grouping)
 * @param limit max rows
 */
export const buzzSuggestions = (
  entries: Entry[],
  viewerId: string,
  describe: (anime: Anime) => BuzzTarget,
  limit = 3
): BuzzSuggestion[] => {
  const now = Date.now();
  const groups = new Map<
    string,
    { latest: Entry; anime: Anime; friends: Set<string> }
  >();

  for (const entry of entries) {
    if (entry.user_id === viewerId || !entry.anime) continue;
    if (now - new Date(entry.created_at).getTime() > BUZZ_WINDOW_MS) continue;

    const key = String(entry.anime.franchise_key ?? entry.anime_id);
    const username = entry.profile?.username ?? entry.user_id;
    const group = groups.get(key);
    if (!group) {
      groups.set(key, {
        latest: entry,
        anime: entry.anime,
        friends: new Set([username]),
      });
      continue;
    }
    group.friends.add(username);
    if (entry.created_at > group.latest.created_at) {
      group.latest = entry;
      group.anime = entry.anime;
    }
  }

  return [...groups.entries()]
    .sort(
      ([, a], [, b]) =>
        b.friends.size - a.friends.size ||
        b.latest.created_at.localeCompare(a.latest.created_at)
    )
    .slice(0, limit)
    .map(([key, { latest, anime, friends }]) => ({
      kind: "buzz",
      id: `buzz-${key}`,
      ...describe(anime),
      meta:
        friends.size > 1
          ? `${friends.size} friends posted about it`
          : `${[...friends][0]} posted about it ${relativePhrase(latest.created_at)}`,
    }));
};
