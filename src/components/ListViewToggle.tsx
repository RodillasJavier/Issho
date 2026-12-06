/**
 * src/components/ListViewToggle.tsx
 *
 * Series / Seasons / All switch beside a profile list's heading. It picks
 * which level of card the list (and its stat tiles) shows; nothing here
 * refetches — the caller derives every view from the one fetch.
 */
import { LIST_VIEW_COPY, LIST_VIEWS } from "../constants/listView";
import type { ListView } from "../constants/listView";

// #region Types
interface ListViewToggleProps {
  view: ListView;
  onChange: (view: ListView) => void;
}
// #endregion Types

// #region Render
export const ListViewToggle = ({ view, onChange }: ListViewToggleProps) => (
  <div
    role="group"
    aria-label="List view"
    className="inline-flex h-9 w-fit items-center gap-0.5 rounded-lg border border-zinc-800 bg-zinc-950 p-0.5"
  >
    {LIST_VIEWS.map((option) => {
      const active = option === view;
      return (
        <button
          key={option}
          type="button"
          aria-pressed={active}
          onClick={() => onChange(option)}
          className={`h-7 cursor-pointer rounded-md px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
            active
              ? "bg-zinc-800 text-white shadow-sm"
              : "text-zinc-400 hover:text-zinc-100"
          }`}
        >
          {LIST_VIEW_COPY[option].label}
        </button>
      );
    })}
  </div>
);
// #endregion Render
