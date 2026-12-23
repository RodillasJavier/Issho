/**
 * src/components/StatusOptionList.tsx
 *
 * The "where are you?" status picker: a radiogroup of full-width option rows.
 * Shared by the Create composer and the list edit modal so the two stay
 * identical rather than merely similar.
 */
import { STATUS_OPTIONS } from "../constants/animeStatus";
import { MEDIA_COPY } from "../constants/mediaCopy";
import type { AnimeStatus, MediaType } from "../types/database.types";
import { RadioRow } from "./ui/RadioRow";

// #region Types
interface StatusOptionListProps {
  value: AnimeStatus | null;
  onChange: (status: AnimeStatus | null) => void;
  /**
   * Whether clicking the selected option clears it. The composer allows
   * publishing without a status; a list entry always has one.
   */
  clearable?: boolean;
  disabled?: boolean;
  /** Picks the wording: "Watching" on an anime, "Reading" on a manga. */
  media: MediaType;
}
// #endregion Types

// #region Render
export const StatusOptionList = ({
  value,
  onChange,
  clearable = false,
  disabled = false,
  media,
}: StatusOptionListProps) => (
  <div
    role="radiogroup"
    aria-label={MEDIA_COPY[media].statusGroupLabel}
    className="space-y-2"
  >
    {STATUS_OPTIONS[media].map((option) => {
      const active = value === option.value;
      return (
        <RadioRow
          key={option.value}
          checked={active}
          onSelect={() => onChange(active && clearable ? null : option.value)}
          icon={option.icon}
          label={option.label}
          description={option.subtitle}
          disabled={disabled}
        />
      );
    })}
  </div>
);
// #endregion Render
