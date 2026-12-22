/**
 * src/constants/animeFormat.ts
 *
 * Display labels for AniList's media `format` values, which `anime.format`
 * stores verbatim (TV, TV_SHORT, MOVIE, ...). Unknown values fall back to the
 * raw string rather than disappearing, so a format AniList adds later still
 * shows up as something.
 */

const FORMAT_LABELS: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "TV Short",
  MOVIE: "Movie",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music",
  MANGA: "Manga",
  ONE_SHOT: "One-shot",
};

/**
 * Human-readable label for an AniList format.
 * @param format The raw `anime.format` value.
 * @returns The label, the raw value when unmapped, or null when absent.
 */
export const formatLabel = (
  format: string | null | undefined
): string | null => (format ? (FORMAT_LABELS[format] ?? format) : null);

// AniList files Korean and Chinese comics under MANGA; the country is what
// readers actually call them by.
const PRINT_LABEL_BY_COUNTRY: Record<string, string> = {
  KR: "Manhwa",
  CN: "Manhua",
  TW: "Manhua",
};

/**
 * What a manga-site title is called: "One-shot" for a single chapter, else
 * "Manhwa"/"Manhua" by country of origin, else "Manga".
 * @param title The row's `format` and `country_of_origin`.
 * @returns The label readers know the format by.
 */
export const printFormatLabel = (title: {
  format?: string | null;
  country_of_origin?: string | null;
}): string =>
  title.format === "ONE_SHOT"
    ? "One-shot"
    : ((title.country_of_origin &&
        PRINT_LABEL_BY_COUNTRY[title.country_of_origin]) ??
      "Manga");
