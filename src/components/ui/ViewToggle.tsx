/**
 * src/components/ui/ViewToggle.tsx
 *
 * Segmented icon + label toggle between a page's layouts (the home feed's
 * cards/list, the Friends page's channels/directory). Labels hide below
 * `sm`, so each button also carries an aria-label to keep a name on mobile.
 */
import type { ElementType } from "react";
import { cn } from "../../styles/tokens";

interface ViewToggleOption<T extends string> {
  value: T;
  label: string;
  icon: ElementType;
}

interface ViewToggleProps<T extends string> {
  options: ViewToggleOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Names the group for screen readers, e.g. "Feed view". */
  label: string;
}

export function ViewToggle<T extends string>({
  options,
  value,
  onChange,
  label,
}: ViewToggleProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-9 w-fit items-center rounded-md border border-neutral-800 bg-neutral-950 p-0.5"
    >
      {options.map(({ value: optionValue, label: optionLabel, icon: Icon }) => {
        const active = optionValue === value;
        return (
          <button
            key={optionValue}
            type="button"
            aria-label={optionLabel}
            aria-pressed={active}
            onClick={() => onChange(optionValue)}
            className={cn(
              "inline-flex h-7 cursor-pointer items-center gap-2 rounded px-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-neutral-800 text-white shadow-sm"
                : "text-neutral-500 hover:text-neutral-200"
            )}
          >
            <Icon className="size-4" aria-hidden />
            <span className="hidden sm:inline">{optionLabel}</span>
          </button>
        );
      })}
    </div>
  );
}
