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
};

/**
 * Human-readable label for an AniList format.
 * @param format The raw `anime.format` value.
 * @returns The label, the raw value when unmapped, or null when absent.
 */
export const formatLabel = (
  format: string | null | undefined
): string | null => (format ? (FORMAT_LABELS[format] ?? format) : null);
