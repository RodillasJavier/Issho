/**
 * src/hooks/useMediaMode.ts
 *
 * Read and switch the current site (anime or manga). `useSyncMediaMode` is
 * for pages that show one particular title: they pull the site along with
 * their content, so a shared manga link opens the manga site.
 */
import { useContext, useEffect } from "react";
import { MediaModeContext } from "../context/MediaModeContext";
import type { MediaType } from "../types/database.types";

export const useMediaMode = () => {
  const context = useContext(MediaModeContext);
  if (context === undefined) {
    throw new Error("useMediaMode must be used within a MediaModeProvider");
  }
  return context;
};

/**
 * Switch the site to match the title on screen, once that title has loaded.
 *
 * Keyed on the content's medium alone, not on the current mode: it must fire
 * when a page's title arrives, and must NOT fire again just because the mode
 * changed — otherwise it would undo the reader's own switch from the wordmark
 * for the moment before that switch navigates them away.
 *
 * @param mediaType the loaded title's medium; undefined while it's loading
 */
export const useSyncMediaMode = (mediaType: MediaType | undefined) => {
  const { setMode } = useMediaMode();

  useEffect(() => {
    if (mediaType) setMode(mediaType);
  }, [mediaType, setMode]);
};
