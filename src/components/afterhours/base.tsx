import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useI18n } from "@/lib/i18n";

/* ---------------------------------------------------------------- Button */

const ahButton = cva(
  "relative inline-flex select-none items-center justify-center gap-2 rounded-2xl font-semibold press outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 active:press-active",
  {
    variants: {
      variant: {
        gold: "bg-gold text-primary-foreground shadow-gold",
        wine: "bg-secondary text-secondary-foreground border border-border hover:bg-accent",
        outline: "border border-border bg-surface/50 text-foreground hover:bg-surface-strong",
        ghost: "text-muted-foreground hover:text-foreground hover:bg-surface/60",
        danger: "bg-destructive/15 text-destructive border border-destructive/40",
      },
      size: {
        lg: "min-h-14 px-6 text-base",
        md: "min-h-12 px-5 text-sm",
        sm: "min-h-10 px-4 text-sm",
        icon: "size-11",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "gold", size: "lg", block: false },
  },
);

export interface AhButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof ahButton> {}

export function AhButton({ className, variant, size, block, ...props }: AhButtonProps) {
  return <button className={cn(ahButton({ variant, size, block }), className)} {...props} />;
}

/* ------------------------------------------------------------------ Card */

export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("surface-card rounded-3xl p-5", className)} {...props} />;
}

export function SelectableCard({
  selected,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "surface-card w-full rounded-3xl p-5 text-start press active:press-active",
        selected
          ? "border-primary/60 shadow-gold ring-1 ring-primary/40"
          : "hover:border-primary/25",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

/* --------------------------------------------------------------- Headings */

export function ScreenHeader({
  title,
  subtitle,
  eyebrow,
  className,
}: {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  className?: string;
}) {
  return (
    <header className={cn("animate-rise space-y-2", className)}>
      {eyebrow ? (
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="text-2xl font-bold leading-snug text-foreground">{title}</h1>
      {subtitle ? <p className="text-sm leading-relaxed text-muted-foreground">{subtitle}</p> : null}
    </header>
  );
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-3">
      <h2 className="text-sm font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {children}
      </h2>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------ Page layout */

export function Screen({
  children,
  className,
  padded = true,
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
}) {
  return (
    <main
      className={cn(
        "mx-auto min-h-screen w-full max-w-md pb-28",
        padded && "px-5 pt-8",
        className,
      )}
    >
      {children}
    </main>
  );
}

/* ------------------------------------------------------------ ConfirmDialog */

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  body,
  confirmLabel,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  body?: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
}) {
  const { t } = useI18n();
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="max-w-[22rem] rounded-3xl border-border bg-popover">
        <AlertDialogHeader>
          <AlertDialogTitle className="text-start text-lg">{title}</AlertDialogTitle>
          {body ? (
            <AlertDialogDescription className="text-start text-sm leading-relaxed">
              {body}
            </AlertDialogDescription>
          ) : null}
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2 sm:justify-start">
          <AlertDialogAction
            onClick={onConfirm}
            className={cn(
              "min-h-12 rounded-2xl",
              destructive
                ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                : "bg-gold text-primary-foreground",
            )}
          >
            {confirmLabel}
          </AlertDialogAction>
          <AlertDialogCancel className="min-h-12 rounded-2xl border-border bg-surface text-foreground">
            {t("cancel")}
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/* ------------------------------------------------------------------ Misc */

export function Pill({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: "muted" | "gold" | "success" | "danger";
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold",
        tone === "muted" && "bg-muted text-muted-foreground",
        tone === "gold" && "bg-primary/15 text-primary",
        tone === "success" && "bg-success/15 text-success",
        tone === "danger" && "bg-destructive/15 text-destructive",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  emoji,
  title,
  body,
  action,
}: {
  emoji: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <Panel className="flex flex-col items-center gap-3 py-10 text-center">
      <div className="text-3xl">{emoji}</div>
      <p className="font-semibold text-foreground">{title}</p>
      {body ? <p className="text-sm text-muted-foreground">{body}</p> : null}
      {action}
    </Panel>
  );
}
