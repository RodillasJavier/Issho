/**
 * src/api/animeMapping.ts
 *
 * Maps AniList Media objects to `anime` table rows. Kept free of the Supabase
 * client so the backfill script can reuse it outside the Vite runtime.
 */
import type { AniListMedia, AniListMediaType } from "../services/anilistApi";
import type { AnimeInsert, MediaType } from "../types/database.types";
import type { FranchiseInfo } from "../services/anilistFranchise";

// AniList MediaStatus → the display strings the app already stores/renders.
// The same five statuses read differently for something you watch and
// something you read, so each medium has its own wording.
const STATUS_MAP: Record<MediaType, Record<string, string>> = {
  anime: {
    FINISHED: "Finished Airing",
    RELEASING: "Currently Airing",
    NOT_YET_RELEASED: "Not Yet Aired",
    CANCELLED: "Cancelled",
    HIATUS: "On Hiatus",
  },
  manga: {
    FINISHED: "Finished",
    RELEASING: "Publishing",
    NOT_YET_RELEASED: "Not Yet Published",
    CANCELLED: "Cancelled",
    HIATUS: "On Hiatus",
  },
};

/** Issho's media type as AniList spells it. */
export const ANILIST_MEDIA_TYPE: Record<MediaType, AniListMediaType> = {
  anime: "ANIME",
  manga: "MANGA",
};

/**
 * Which of Issho's two sites an AniList entry belongs on. Anything that isn't
 * explicitly MANGA is anime, matching the column's default.
 */
export const mediaTypeOf = (media: { type: string }): MediaType =>
  media.type === "MANGA" ? "manga" : "anime";

// AniList descriptions embed HTML (<br>, <i>, entities) even with
// asHtml: false — the UI renders plain text, so strip it on the way in
const stripHtml = (html: string): string =>
  html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

/**
 * The name an AniList title goes by in Issho: English, else romaji. Shared by
 * the import mapping and every pre-import display (search rows, cards), so a
 * result is called the same thing before and after it's imported.
 */
export const anilistDisplayTitle = (media: {
  title: Pick<AniListMedia["title"], "english" | "romaji">;
}): string | null => media.title.english ?? media.title.romaji;

/**
 * Convert AniList media to our database format. Prefers English titles when
 * available; stores the native (Japanese) title alongside.
 *
 * @param media AniListMedia object from the AniList API
 * @param franchise Resolved franchise key/title for the entry
 * @returns AnimeInsert object for database upsert
 */
export const mapAniListToAnime = (
  media: AniListMedia,
  franchise?: FranchiseInfo
): AnimeInsert => {
  const mediaType = mediaTypeOf(media);

  return {
    media_type: mediaType,
    name: anilistDisplayTitle(media) ?? String(media.id),
    name_japanese: media.title.native,
    anilist_id: media.id,
    mal_id: media.idMal,
    cover_image_url: media.coverImage.extraLarge ?? media.coverImage.large,
    banner_image_url: media.bannerImage,
    // Column is NOT NULL but AniList descriptions can be null
    description: media.description ? stripHtml(media.description) : "",
    episode_count: media.episodes,
    chapter_count: media.chapters,
    volume_count: media.volumes,
    country_of_origin: media.countryOfOrigin,
    year: media.seasonYear ?? media.startDate.year,
    genres: media.genres.length > 0 ? media.genres.join(", ") : null,
    status: media.status
      ? (STATUS_MAP[mediaType][media.status] ?? media.status)
      : null,
    format: media.format,
    anilist_url: media.siteUrl,
    mal_url: media.idMal
      ? `https://myanimelist.net/${mediaType}/${media.idMal}`
      : null,
    franchise_key: franchise?.key ?? null,
    franchise_title: franchise?.title ?? null,
  };
};
