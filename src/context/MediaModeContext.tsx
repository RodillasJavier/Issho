/**
 * src/context/MediaModeContext.tsx
 *
 * Which of Issho's two sites — anime or manga — the app is showing. Consume
 * via `useMediaMode()`; provided app-wide by MediaModeProvider.
 */
import { createContext } from "react";
import type { MediaType } from "../types/database.types";

export interface MediaModeContextType {
  mode: MediaType;
  setMode: (mode: MediaType) => void;
}

export const MediaModeContext = createContext<MediaModeContextType | undefined>(
  undefined
);
