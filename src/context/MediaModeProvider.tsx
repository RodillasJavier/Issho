/**
 * src/context/MediaModeProvider.tsx
 *
 * Holds the current site (anime or manga) for the whole app and remembers it
 * on the device. One shared value rather than a per-component read of
 * localStorage: the navbar, the feed, search and the profile must all flip
 * together the moment the wordmark's menu is used.
 */
import { useCallback, useMemo, useState, type ReactNode } from "react";
import {
  DEFAULT_MEDIA_MODE,
  MEDIA_MODE_STORAGE_KEY,
  isMediaMode,
} from "../constants/mediaMode";
import type { MediaType } from "../types/database.types";
import { readStoredChoice, storeChoice } from "../utils/storedChoice";
import { MediaModeContext } from "./MediaModeContext";

const readStoredMode = (): MediaType =>
  readStoredChoice(MEDIA_MODE_STORAGE_KEY, isMediaMode, DEFAULT_MEDIA_MODE);

export const MediaModeProvider = ({ children }: { children: ReactNode }) => {
  // Read once on mount, not per render: re-reading would let a switch made in
  // another tab flip this one mid-visit.
  const [mode, setModeState] = useState<MediaType>(readStoredMode);

  const setMode = useCallback((next: MediaType) => {
    setModeState(next);
    storeChoice(MEDIA_MODE_STORAGE_KEY, next);
  }, []);

  const value = useMemo(() => ({ mode, setMode }), [mode, setMode]);

  return (
    <MediaModeContext.Provider value={value}>
      {children}
    </MediaModeContext.Provider>
  );
};
