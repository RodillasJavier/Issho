/**
 * src/components/ui/RadioRow.tsx
 *
 * One full-width option in a radiogroup: icon (a radio mark unless given
 * one), label, description, and optional trailing content. The parent
 * supplies the `role="radiogroup"`.
 */
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn, focusRing } from "../../styles/tokens";

interface RadioRowProps {
  checked: boolean;
  onSelect: () => void;
  icon?: LucideIcon;
  label: string;
  description: string;
  /** Pushed to the row's far edge. */
  trailing?: ReactNode;
  disabled?: boolean;
}

const RadioMark = ({ checked }: { checked: boolean }) => (
  <span className="m-0.5 grid size-4 place-items-center rounded-full border-2 border-current">
    {checked && <span className="size-1.5 rounded-full bg-current" />}
  </span>
);

export const RadioRow = ({
  checked,
  onSelect,
  icon: Icon,
  label,
  description,
  trailing,
  disabled = false,
}: RadioRowProps) => (
  <button
    type="button"
    role="radio"
    aria-checked={checked}
    disabled={disabled}
    onClick={onSelect}
    className={cn(
      "flex w-full cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      focusRing,
      checked
        ? "border-rose-400/60 bg-rose-400/10"
        : "border-line bg-field hover:border-line-strong"
    )}
  >
    <span
      aria-hidden
      className={cn("shrink-0", checked ? "text-rose-300" : "text-zinc-500")}
    >
      {Icon ? <Icon className="size-5" /> : <RadioMark checked={checked} />}
    </span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-zinc-100">{label}</span>
      <span className="block text-xs text-zinc-500">{description}</span>
    </span>
    {trailing && <span className="ml-auto shrink-0">{trailing}</span>}
  </button>
);
