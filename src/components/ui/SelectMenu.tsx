/**
 * src/components/ui/SelectMenu.tsx
 *
 * Compact "Label  Value ⌄" dropdown for picking one sort or filter value
 * above a list (the profile list's sort, the calendar's season filters).
 */
import { Check, ChevronDown, type LucideIcon } from "lucide-react";
import { useDismissableMenu } from "../../hooks/useDismissableMenu";
import { cn } from "../../styles/tokens";

interface SelectMenuProps<T extends string> {
  /** What the value is, shown before it: "Sort". */
  label: string;
  /** Stands in for the label below `sm`; without one the label always shows. */
  icon?: LucideIcon;
  /** Accessible name of the open list. Defaults to `label`. */
  menuLabel?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Which edge of the button the open list lines up with. */
  align?: "left" | "right";
}

export function SelectMenu<T extends string>({
  label,
  icon: Icon,
  menuLabel = label,
  options,
  value,
  onChange,
  align = "right",
}: SelectMenuProps<T>) {
  const { open, setOpen, containerRef } = useDismissableMenu<HTMLDivElement>();
  const active = options.find((option) => option.value === value) ?? options[0];

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={cn(
          "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border bg-zinc-950 px-3 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-400",
          open ? "border-zinc-700" : "border-zinc-800 hover:border-zinc-700"
        )}
      >
        {/* All-caps mono text has almost no descender, so centering its box
            against the value (which has real descenders) still reads a couple
            pixels high — translate-y-px nudges the icon+label pair down to
            compensate. */}
        {Icon && (
          <Icon aria-hidden className="size-4 translate-y-px text-zinc-500" />
        )}
        <span
          className={cn(
            "translate-y-px font-mono text-xs leading-none tracking-[0.18em] text-zinc-500 uppercase",
            Icon && "hidden sm:inline"
          )}
        >
          {label}
        </span>
        <span className="font-medium text-zinc-300">{active.label}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            "size-4 text-zinc-500 transition-transform duration-200",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={menuLabel}
          className={cn(
            "absolute z-20 mt-2 overflow-hidden rounded-lg border border-zinc-800 bg-neutral-950 py-1 shadow-xl",
            align === "left" ? "left-0 w-48" : "right-0 w-56"
          )}
        >
          {options.map((option) => {
            const selected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-neutral-900 focus:outline-none focus-visible:bg-neutral-900",
                    selected
                      ? "text-rose-400"
                      : "text-zinc-400 hover:text-zinc-100"
                  )}
                >
                  {option.label}
                  {selected && (
                    <Check aria-hidden className="size-4 shrink-0" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
