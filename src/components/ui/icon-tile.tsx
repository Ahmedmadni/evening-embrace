import * as React from "react";
import { Check, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Structured icon-tile: icon + optional label + selected state + accent
 * background + tap feedback. Replaces ad hoc emoji circles across the app.
 */
export interface IconTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon;
  label?: React.ReactNode;
  selected?: boolean;
  accentClassName?: string;
}

export const IconTile = React.forwardRef<HTMLButtonElement, IconTileProps>(
  ({ icon: Icon, label, selected, accentClassName, className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        type="button"
        aria-pressed={selected}
        className={cn(
          "press active:press-active relative flex flex-col items-center justify-center gap-1.5 rounded-xl border p-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring",
          selected
            ? "border-primary bg-primary/10 text-primary shadow-sm"
            : "border-border bg-surface text-foreground hover:border-primary/40 hover:bg-muted",
          className,
        )}
        {...props}
      >
        <span
          className={cn(
            "flex size-10 items-center justify-center rounded-lg",
            selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
            accentClassName,
          )}
        >
          <Icon className="size-5" strokeWidth={2} />
        </span>
        {label ? <span className="text-label leading-tight">{label}</span> : null}
        {selected ? (
          <span className="absolute -top-1.5 -end-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <Check className="size-3" strokeWidth={3} />
          </span>
        ) : null}
      </button>
    );
  },
);
IconTile.displayName = "IconTile";
