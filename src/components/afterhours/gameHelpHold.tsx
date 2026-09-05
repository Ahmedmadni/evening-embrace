import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CircleHelp, Hand } from "lucide-react";
import { gameHelpCopy, type GameHelpId } from "@/lib/game/gameHelp";
import { cn } from "@/lib/utils";

export function GameHelpHoldIcon({
  gameId,
  lang,
  className,
  compact = false,
}: {
  gameId: GameHelpId;
  lang: "ar" | "en";
  className?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const copy = gameHelpCopy(gameId, lang);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("blur", close);
    document.addEventListener("visibilitychange", close);
    return () => {
      window.removeEventListener("blur", close);
      document.removeEventListener("visibilitychange", close);
    };
  }, [open]);

  const openHelp = (event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    setOpen(true);
  };

  const closeHelp = (event?: React.PointerEvent<HTMLButtonElement>) => {
    event?.preventDefault();
    event?.stopPropagation();
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        aria-label={lang === "ar" ? `اضغط باستمرار لمعرفة طريقة لعب ${copy.title}` : `Press and hold to learn how to play ${copy.title}`}
        title={lang === "ar" ? "اضغط باستمرار لمعرفة طريقة اللعب" : "Press and hold for how to play"}
        onPointerDown={openHelp}
        onPointerUp={closeHelp}
        onPointerCancel={closeHelp}
        onLostPointerCapture={() => setOpen(false)}
        onContextMenu={(event) => event.preventDefault()}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
        }}
        onKeyDown={(event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        onKeyUp={(event) => {
          if (event.key === " " || event.key === "Enter") {
            event.preventDefault();
            setOpen(false);
          }
        }}
        className={cn(
          "press inline-flex shrink-0 touch-none select-none items-center justify-center rounded-full border border-border bg-surface text-primary shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "size-8" : "size-9",
          className,
        )}
      >
        <CircleHelp className={compact ? "size-4" : "size-[18px]"} aria-hidden />
      </button>

      {mounted && open
        ? createPortal(
            <div
              className="pointer-events-none fixed inset-0 z-[120] flex items-center justify-center bg-background/88 px-5 py-8 backdrop-blur-md"
              role="status"
              aria-live="polite"
            >
              <div className="w-full max-w-md rounded-3xl border border-primary/25 bg-surface p-5 text-start shadow-2xl">
                <div className="flex items-start gap-3">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <CircleHelp className="size-6" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
                      {lang === "ar" ? "طريقة اللعب" : "How to play"}
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-foreground">{copy.title}</h2>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{copy.goal}</p>
                  </div>
                </div>

                <ol className="mt-5 space-y-3">
                  {copy.steps.map((step, index) => (
                    <li key={`${gameId}-${index}`} className="flex gap-3 text-sm leading-relaxed text-foreground">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                        {index + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>

                {copy.note ? (
                  <p className="mt-4 rounded-2xl border border-border bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                    {copy.note}
                  </p>
                ) : null}

                <div className="mt-5 flex items-center justify-center gap-2 text-[11px] font-semibold text-muted-foreground">
                  <Hand className="size-4" aria-hidden />
                  <span>{lang === "ar" ? "ارفع إصبعك لإغلاق الشرح" : "Release to close"}</span>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
