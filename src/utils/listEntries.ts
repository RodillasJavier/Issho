/**
 * src/utils/listEntries.ts
 *
 * Turns a user's flat list entries into the series-level cards the profile
 * page renders — one card per franchise (or per standalone show), never one
 * per season.
 *
 * The card set is the union of both list levels. Grouping the per-season
 * entries alone would drop any series tracked at the series level only, which
 * is exactly what happens after "+ Track Whole Series".
 */
import { franchiseHero, groupUserEntriesByFranchise } from "./franchise";
import type { UserFranchiseGroup } from "./franchise";
import type {
  ListEntry,
  AnimeListEntry,
  FranchiseListEntry,
} from "../types/listEntry";
import type {
  Anime,
  AnimeStatus,
  Franchise,
  MediaType,
  UserAnimeEntry,
} from "../types/database.types";
import { formatLabel } from "../constants/animeFormat";
import { lengthLabel } from "../constants/mediaCopy";
import type { ListView } from "../constants/listView";

// #region Types
export interface ProfileListCardModel {
  /** Stable React key and identity for the card */
  groupKey: string;
  /** Set when the card represents a franchise rather than a standalone show */
  franchiseKey: number | null;
  title: string;
  /** The user's per-season entries within this group (may be empty) */
  seasons: UserAnimeEntry[];
  /** The user's series-level entry, when they have one */
  franchiseEntry: FranchiseListEntry | null;
  /**
   * True when the card is series-level: it has a franchise key and either a
   * series row or more than one season in the list.
   */
  isFranchise: boolean;
  /** Cover art, from the series row's members or the lead season */
  coverUrl: string | null;
  /** Release years across the group's known members */
  years: number[];
  /** Which site the card belongs to. Series cards are always anime. */
  media: MediaType;
  /** "12 eps" / "327 ch" / "One-shot", for standalone titles only */
  lengthLabel: string | null;
  /** Comma-separated genres, for standalone shows only */
  genres: string | null;
  /** Effective status: the series row's, else derived from the seasons */
  status: AnimeStatus;
  /** Effective score — never derived, so it is null without a series row */
  score: number | null;
  review: string | null;
  updatedAt: string;
  /** Anime id to link to, for standalone shows */
  animeId: string | null;
  /**
   * The series a season card was split out of, for the season-level views.
   * Null on every card `buildProfileListCards` itself returns.
   */
  seriesTitle: string | null;
}
// #endregion Types

/**
 * A series-level status inferred from the user's per-season statuses, for
 * franchises they track season-by-season without ever setting a series
 * status. Display only — never written back, so the two levels stay
 * independent.
 *
 * Deliberately never returns "completed". Having watched every season in your
 * list does not mean the series is finished — it may still be airing, and
 * plenty of people keep an ongoing show at "watching" precisely because
 * they're caught up rather than done. Declaring a series complete is a claim
 * only its owner can make, so the most this will infer is "watching".
 */
export const deriveSeriesStatus = (statuses: AnimeStatus[]): AnimeStatus => {
  if (statuses.length === 0) return "not_started";
  // Caught up counts the same as mid-way: in progress, not finished.
  if (statuses.some((s) => s === "watching" || s === "completed")) {
    return "watching";
  }
  if (statuses.every((status) => status === "dropped")) return "dropped";
  return "not_started";
};

/**
 * Which site a list entry belongs to. A series-level entry is anime by
 * definition (manga is flat); a per-title entry follows its joined title, and
 * counts as anime (the column's default) when the title didn't join.
 */
export const listEntryMedia = (entry: ListEntry): MediaType =>
  entry.kind === "franchise" ? "anime" : (entry.anime?.media_type ?? "anime");

/**
 * A user's list narrowed to one site (see `listEntryMedia`). This splits a
 * list the viewer was already allowed to read — it is display logic, not a
 * privacy boundary.
 *
 * @param entries the user's entries at both levels, both sites
 * @param media the site being shown
 * @returns the entries that belong on that site
 */
export const listEntriesForMedia = (
  entries: ListEntry[],
  media: MediaType
): ListEntry[] => entries.filter((entry) => listEntryMedia(entry) === media);

/** A standalone card's length: a one-shot says so instead of "1 ch". */
const cardLengthLabel = (anime: Anime): string | null =>
  anime.media_type === "manga" && anime.format === "ONE_SHOT"
    ? formatLabel(anime.format)
    : lengthLabel(anime, true);

/** Most recent of a set of timestamps, for a card built from several rows. */
const latestTimestamp = (timestamps: (string | null | undefined)[]): string => {
  const present = timestamps.filter((value): value is string => value != null);
  return present.length > 0 ? present.sort().at(-1)! : "";
};

/**
 * Build a card from a group of the user's per-season entries. The series'
 * title and cover come from `franchise` when it's known: the user's own
 * seasons may not include the one that stands for the series, and a list with
 * only season 3 in it shouldn't call the whole show "Season 3".
 */
const cardFromSeasonGroup = (
  group: UserFranchiseGroup,
  franchiseEntry: FranchiseListEntry | null,
  franchise?: Franchise
): ProfileListCardModel => {
  const lead = group.entries[0];
  const members = group.entries
    .map((entry) => entry.anime)
    .filter((anime): anime is Anime => anime != null);

  // A group is series-level once the user tracks it as a series, or once it
  // holds more than one season. A lone season with no series row is still
  // presented as the show itself.
  const isFranchise =
    group.franchiseKey != null &&
    (franchiseEntry != null || group.entries.length > 1);

  const seasonStatuses = group.entries.map((entry) => entry.status);

  return {
    groupKey: group.groupKey,
    franchiseKey: group.franchiseKey,
    title: isFranchise
      ? (franchise?.display_title ?? group.title)
      : (lead.anime?.name ?? group.title),
    seasons: group.entries,
    franchiseEntry,
    isFranchise,
    coverUrl:
      (isFranchise
        ? (franchise?.cover_image_url ?? franchiseHero(members).coverUrl)
        : lead.anime?.cover_image_url) ?? null,
    years: members
      .map((anime) => anime.year)
      .filter((year): year is number => year != null),
    media: lead.anime?.media_type ?? "anime",
    lengthLabel:
      isFranchise || !lead.anime ? null : cardLengthLabel(lead.anime),
    genres: isFranchise ? null : (lead.anime?.genres ?? null),
    status: isFranchise
      ? (franchiseEntry?.status ?? deriveSeriesStatus(seasonStatuses))
      : lead.status,
    score: isFranchise ? (franchiseEntry?.score ?? null) : lead.score,
    review: isFranchise ? (franchiseEntry?.review ?? null) : lead.review,
    updatedAt: isFranchise
      ? (franchiseEntry?.updated_at ??
        latestTimestamp(group.entries.map((entry) => entry.updated_at)))
      : lead.updated_at,
    animeId: isFranchise ? null : lead.anime_id,
    seriesTitle: null,
  };
};

/**
 * Build a card for a series the user tracks at the series level only, with no
 * seasons of it in their list. user_franchise_entries carries no metadata, so
 * the title, art and year span come from the `franchises` view — which
 * computes them in SQL rather than making the client fetch every member row.
 */
const cardFromFranchiseEntry = (
  entry: FranchiseListEntry,
  franchise: Franchise | undefined
): ProfileListCardModel => ({
  groupKey: `f:${entry.franchise_key}`,
  franchiseKey: entry.franchise_key,
  title: franchise?.display_title ?? franchise?.title ?? "Unknown Series",
  seasons: [],
  franchiseEntry: entry,
  isFranchise: true,
  coverUrl: franchise?.cover_image_url ?? null,
  years: [franchise?.first_year, franchise?.last_year].filter(
    (year): year is number => year != null
  ),
  media: "anime",
  lengthLabel: null,
  genres: null,
  status: entry.status,
  score: entry.score,
  review: entry.review,
  updatedAt: entry.updated_at,
  animeId: null,
  seriesTitle: null,
});

/**
 * Build the profile's series-level cards from a user's list.
 *
 * @param entries the user's entries at both levels
 * @param franchises rows of the `franchises` view for the series in the list
 *   (see `seriesFranchiseKeys`); a series without one falls back to what its
 *   own seasons say
 * @returns one card per franchise or standalone show
 */
export const buildProfileListCards = (
  entries: ListEntry[],
  franchises: Franchise[] = []
): ProfileListCardModel[] => {
  const seasonEntries = entries.filter(
    (entry): entry is AnimeListEntry => entry.kind === "anime"
  );
  const franchiseEntries = entries.filter(
    (entry): entry is FranchiseListEntry => entry.kind === "franchise"
  );

  const franchiseEntryByKey = new Map(
    franchiseEntries.map((entry) => [entry.franchise_key, entry])
  );

  const franchiseByKey = new Map(
    franchises.map((franchise) => [franchise.anilist_root_id, franchise])
  );

  const groups = groupUserEntriesByFranchise(seasonEntries);
  const cards = groups.map((group) =>
    cardFromSeasonGroup(
      group,
      group.franchiseKey != null
        ? (franchiseEntryByKey.get(group.franchiseKey) ?? null)
        : null,
      group.franchiseKey != null
        ? franchiseByKey.get(group.franchiseKey)
        : undefined
    )
  );

  // Series the user tracks with none of its seasons in their list. Without
  // this the row exists but nothing ever renders it.
  const coveredKeys = new Set(
    groups
      .map((group) => group.franchiseKey)
      .filter((key): key is number => key != null)
  );

  for (const entry of franchiseEntries) {
    if (coveredKeys.has(entry.franchise_key)) continue;
    cards.push(
      cardFromFranchiseEntry(entry, franchiseByKey.get(entry.franchise_key))
    );
  }

  return cards;
};

/**
 * One season of a series card, as a card of its own. Built through the same
 * path as a lone season, so it is not series-level: its status, rating,
 * review, link and edit target are all the season's, never the series'.
 */
const seasonCard = (
  season: UserAnimeEntry,
  series: ProfileListCardModel
): ProfileListCardModel => ({
  ...cardFromSeasonGroup(
    {
      // `s:` so it never collides with the series card's `f:` key in "all".
      groupKey: `s:${season.id}`,
      franchiseKey: series.franchiseKey,
      title: series.title,
      entries: [season],
    },
    null
  ),
  seriesTitle: series.title,
});

/**
 * The profile's cards for a view level, derived from `buildProfileListCards`.
 *
 * - `series`: the cards as built, one per franchise or standalone show.
 * - `seasons`: every series card split into its seasons. A standalone show is
 *   already a season, so it stays as is; a series tracked with no seasons in
 *   the list has nothing to split into and drops out.
 * - `all`: both — each series card followed by its seasons. Standalone shows
 *   still appear once.
 *
 * This is what lets a dropped season of a series still marked "watching"
 * show up under Dropped (#50).
 *
 * @param cards the output of `buildProfileListCards`
 * @param view the selected view level
 * @returns the cards to show, in the same order as their series
 */
export const cardsForView = (
  cards: ProfileListCardModel[],
  view: ListView
): ProfileListCardModel[] => {
  if (view === "series") return cards;

  return cards.flatMap((card) => {
    if (!card.isFranchise) return [card];
    const seasons = card.seasons.map((season) => seasonCard(season, card));
    return view === "all" ? [card, ...seasons] : seasons;
  });
};

/**
 * Whether a card matches the profile's list search: its own title, any
 * season in it (English or Japanese name, or its franchise's stored title),
 * or — for a season split out of a series — that series' display title, so
 * "One Piece" still finds its films and specials in the season-level views.
 * Both titles are checked because the display title can differ from the
 * stored franchise_title.
 *
 * @param card the card to test
 * @param search the query, already trimmed and lower-cased; empty matches all
 * @returns true when the card should stay in the list
 */
export const cardMatchesSearch = (
  card: ProfileListCardModel,
  search: string
): boolean => {
  if (!search) return true;
  return (
    card.title.toLowerCase().includes(search) ||
    (card.seriesTitle?.toLowerCase().includes(search) ?? false) ||
    card.seasons.some(
      (season) =>
        season.anime?.name.toLowerCase().includes(search) ||
        season.anime?.name_japanese?.toLowerCase().includes(search) ||
        // A season tracked on its own (no series row, so never split and
        // given no seriesTitle) still belongs to its franchise.
        season.anime?.franchise_title?.toLowerCase().includes(search)
    )
  );
};

/**
 * Franchise keys of the cards a list shows as a series, for looking up what
 * each is called. Standalone shows are left out: they need no lookup, and
 * hundreds of keys would overrun the request URL. In numeric order, so an edit
 * that reorders the list (it is sorted by last update) isn't a different set.
 *
 * @param entries the user's entries at both levels
 */
export const seriesFranchiseKeys = (entries: ListEntry[]): number[] =>
  buildProfileListCards(entries)
    .filter((card) => card.isFranchise)
    .flatMap((card) => card.franchiseKey ?? [])
    .sort((a, b) => a - b);
