import { Link, useRouterState } from "@tanstack/react-router";
import { Home, Moon, Layers, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { GameHelpHoldIcon } from "@/components/afterhours/gameHelpHold";
import type { GameHelpId } from "@/lib/game/gameHelp";

const ITEMS = [
  { to: "/", labelKey: "nav_home", Icon: Home },
  { to: "/night", labelKey: "nav_night", Icon: Moon },
  { to: "/deck", labelKey: "nav_deck", Icon: Layers },
  { to: "/profile", labelKey: "nav_profile", Icon: User },
] as const;

const ROUTE_GAME_HELP: ReadonlyArray<[prefix: string, gameId: GameHelpId]> = [
  ["/night/know-me", "know_me"],
  ["/night/positions", "positions"],
  ["/night/commands", "commands"],
  ["/night/scratch", "scratch"],
  ["/night/lucky", "lucky"],
  ["/night/board", "board"],
  ["/night/dare", "dare"],
  ["/night/play", "director"],
];

function gameHelpForPath(pathname: string): GameHelpId | undefined {
  return ROUTE_GAME_HELP.find(([prefix]) => pathname.startsWith(prefix))?.[1];
}

export function BottomNavigation() {
  const { t } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav
      aria-label={t("nav_home")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/85 backdrop-blur-xl"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
        {ITEMS.map(({ to, labelKey, Icon }) => {
          const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
          return (
            <li key={to} className="flex-1">
              <Link
                to={to}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl press",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className={cn("size-5", active && "drop-shadow-[0_0_10px_currentColor]")} />
                <span className="text-[11px] font-semibold">{t(labelKey)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function GameHeader({
  title,
  onExit,
  exitLabel,
  helpGameId,
}: {
  title: string;
  onExit?: () => void;
  exitLabel?: string;
  helpGameId?: GameHelpId;
}) {
  const { lang } = useI18n();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const resolvedHelpGameId = helpGameId ?? gameHelpForPath(pathname);

  return (
    <header className="sticky top-0 z-30 -mx-5 mb-4 flex items-center justify-between gap-3 border-b border-border bg-background/80 px-5 py-3 backdrop-blur-xl">
      <div className="flex min-w-0 items-center gap-2">
        <span className="truncate text-sm font-bold uppercase tracking-[0.2em] text-primary/90">{title}</span>
        {resolvedHelpGameId ? <GameHelpHoldIcon gameId={resolvedHelpGameId} lang={lang} compact /> : null}
      </div>
      {onExit ? (
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-11 items-center rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground press"
        >
          {exitLabel}
        </button>
      ) : null}
    </header>
  );
}
