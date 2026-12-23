/**
 * src/utils/storedChoice.ts
 *
 * A remembered choice from a fixed set (the feed's layout, the site mode),
 * kept in localStorage. Storage can throw (Safari private mode, blocked site
 * data); these are niceties, so a failure just means the choice isn't
 * remembered past this visit.
 */

/**
 * @param key localStorage key
 * @param isValid guard for the set of allowed values
 * @param fallback returned when nothing valid is stored, or storage throws
 * @returns the stored choice, or `fallback`
 */
export const readStoredChoice = <T extends string>(
  key: string,
  isValid: (value: string | null) => value is T,
  fallback: T
): T => {
  try {
    const stored = localStorage.getItem(key);
    return isValid(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
};

export const storeChoice = (key: string, value: string): void => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not remembered; see the file header.
  }
};
