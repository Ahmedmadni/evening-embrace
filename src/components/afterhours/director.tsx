import { Crown, Flame, Heart, Layers3, Sparkles, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";
import { AhButton, Panel } from "./base";
import { PlayerBadge } from "./game";
import { AppIcon } from "./appIcon";
import type {
  DirectorGameType,
  GameDirectorState,
  NightWinner,
} from "@/lib/game/gameDirector";
import type { Player, PlayerSlot, Wallet } from "@/lib/game/types";
import { managedImageForGame } from "@/lib/admin/managedContentRuntime";

export const DIRECTOR_GAME_META: Record<
  DirectorGameType,
  { emoji: string; titleAr: string; titleEn: string }
> = {
  couple_board: { emoji: "Dices", titleAr: "لودو الحب", titleEn: "Love Ludo" },
  know_me: { emoji: "Brain", titleAr: "تعرفني بجد؟", titleEn: "Know Me?" },
  dare: { emoji: "Flame", titleAr: "ورّيني جرأتك", titleEn: "Dare Me" },
  lucky: { emoji: "CircleDashed", titleAr: "لفة وحكم", titleEn: "Spin & Dare" },
  position_cards: {
    emoji: "Images",
    titleAr: "كروت القرب",
    titleEn: "Close Cards",
  },
  scratch: {
    emoji: "Layers3",
    titleAr: "اكشط واكشف",
    titleEn: "Scratch & Reveal",
  },
  secret_sequence: {
    emoji: "ListOrdered",
    titleAr: "خطتنا السرية",
    titleEn: "Our Secret Plan",
  },
  midnight_draft: {
    emoji: "GalleryHorizontal",
    titleAr: "اختار وخبّي",
    titleEn: "Pick & Hide",
  },
  intimacy_sync: {
    emoji: "HeartHandshake",
    titleAr: "إحنا شبه بعض؟",
    titleEn: "Are We in Sync?",
  },
  secret_auction: {
    emoji: "Gavel",
    titleAr: "مين هيدفع أكتر؟",
    titleEn: "Who Bids More?",
  },
  the_deal: {
    emoji: "Handshake",
    titleAr: "نتفق ولا نبدّل؟",
    titleEn: "Deal or Swap?",
  },
  chain_reaction: {
    emoji: "Link",
    titleAr: "كمّل ولا أوقف؟",
    titleEn: "Keep Going?",
  },
  midnight_memory: {
    emoji: "PanelsTopLeft",
    titleAr: "فاكر ولا لأ؟",
    titleEn: "Do You Remember?",
  },
  double_or_nothing: {
    emoji: "Swords",
    titleAr: "يا تكسب يا تخسر",
    titleEn: "Double or Nothing",
  },
  crossroads: {
    emoji: "Signpost",
    titleAr: "هتختار إيه؟",
    titleEn: "Which One?",
  },
  the_vault: {
    emoji: "LockKeyhole",
    titleAr: "افتح الخزنة",
    titleEn: "Crack the Vault",
  },
  midnight_heist: {
    emoji: "SearchCheck",
    titleAr: "المهمة السرية",
    titleEn: "The Secret Mission",
  },
};

const DIRECTOR_GAME_ILLUSTRATION: Record<DirectorGameType, string> = {
  couple_board: "/assets/illustrations/ludo-couple.webp",
  know_me: "/assets/illustrations/know-me.webp",
  dare: "/assets/illustrations/dare.webp",
  lucky: "/assets/illustrations/lucky-wheel.webp",
  position_cards: "/assets/illustrations/card-deck.webp",
  scratch: "/assets/illustrations/card-deck.webp",
  secret_sequence: "/assets/illustrations/secret-games.webp",
  midnight_draft: "/assets/illustrations/midnight-draft.webp",
  intimacy_sync: "/assets/illustrations/intimacy-sync.webp",
  secret_auction: "/assets/illustrations/secret-auction.webp",
  the_deal: "/assets/illustrations/the-deal.webp",
  chain_reaction: "/assets/illustrations/chain-reaction.webp",
  midnight_memory: "/assets/illustrations/midnight-memory.webp",
  double_or_nothing: "/assets/illustrations/double-or-nothing.webp",
  crossroads: "/assets/illustrations/crossroads.webp",
  the_vault: "/assets/illustrations/the-vault.webp",
  midnight_heist: "/assets/illustrations/midnight-heist.webp",
};

/* ------------------------------------------------------------- DirectorHeader */

export function DirectorHeader({ onExit }: { onExit: () => void }) {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-30 -mx-5 mb-4 flex items-center justify-between gap-3 border-b border-border bg-background/80 px-5 py-3 backdrop-blur-xl">
      <span className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-[0.2em] text-primary">
        <Sparkles className="size-4" strokeWidth={2} aria-hidden />
        {t("director_title")}
      </span>
      <button
        type="button"
        onClick={onExit}
        className="inline-flex min-h-11 items-center rounded-full border border-border px-3 text-xs font-semibold text-muted-foreground press"
      >
        {t("know_me_exit")}
      </button>
    </header>
  );
}

/* -------------------------------------------------------------- RoundCounter */

export function RoundCounter({
  current,
  total,
}: {
  current: number;
  total: number;
}) {
  const { t } = useI18n();
  const pct = total > 0 ? Math.min(100, (current / total) * 100) : 0;
  return (
    <div className="animate-rise space-y-2 text-center">
      <p className="text-lg font-bold text-gold">
        {t("director_round_of")
          .replace("{current}", String(current))
          .replace("{total}", String(total))}
      </p>
      <div className="mx-auto h-2 w-full max-w-xs overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-gold transition-all"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ FireBoostCard */

/** Games whose reward is Love-Points based and can be doubled by a Fire boost. */
export const FIRE_BOOST_GAMES: DirectorGameType[] = [
  "know_me",
  "dare",
  "couple_board",
];

export function FireBoostCard({
  fireTokens,
  armed,
  onArm,
  onDisarm,
  ownerName,
}: {
  fireTokens: number;
  armed: boolean;
  onArm: () => void;
  onDisarm: () => void;
  ownerName?: string | undefined;
}) {
  const { t } = useI18n();
  const unavailable = fireTokens <= 0;
  return (
    <Panel
      className={cn(
        "animate-rise space-y-3 text-center",
        armed && "border-primary shadow-accent ring-1 ring-primary/30",
      )}
    >
      <p className="flex items-center justify-center gap-1.5 text-sm font-bold text-foreground">
        <Flame className="size-4 text-accent" strokeWidth={2} aria-hidden />
        {t("fire_boost_title")}
      </p>
      <p className="text-xs text-muted-foreground">{t("fire_boost_body")}</p>
      <p className="text-xs font-semibold tabular-nums">
        {t("fire_boost_tokens").replace("{count}", String(fireTokens))}
        {ownerName ? ` · ${ownerName}` : ""}
      </p>
      {unavailable ? (
        <p className="text-xs font-semibold text-muted-foreground">
          {t("fire_boost_none")}
        </p>
      ) : armed ? (
        <div className="grid gap-2">
          <p className="text-xs font-bold text-primary">
            {t("fire_boost_armed")}
          </p>
          <AhButton variant="outline" size="md" block onClick={onDisarm}>
            {t("fire_boost_cancel")}
          </AhButton>
        </div>
      ) : (
        <div className="grid gap-2">
          <AhButton variant="outline" size="md" block onClick={onArm}>
            <Flame className="size-4" strokeWidth={2} aria-hidden />
            {t("fire_boost_activate")}
          </AhButton>
          <p className="text-[11px] text-muted-foreground">
            {t("fire_boost_cost")}
          </p>
        </div>
      )}
    </Panel>
  );
}

/* ----------------------------------------------------------- NextGameReveal */

export function NextGameReveal({
  gameType,
  player,
  onStart,
  disabled,
  boost,
}: {
  gameType: DirectorGameType;
  player?: Player | undefined;
  onStart: () => void;
  disabled?: boolean;
  boost?:
    | {
        fireTokens: number;
        armed: boolean;
        onArm: () => void;
        onDisarm: () => void;
      }
    | undefined;
}) {
  const { t, lang } = useI18n();
  const meta = DIRECTOR_GAME_META[gameType];
  const showBoost = boost && FIRE_BOOST_GAMES.includes(gameType);
  return (
    <div className="space-y-4">
      <Panel className="animate-rise flex flex-col items-center gap-4 py-10 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
          {t("director_next_game")}
        </p>
        <div
          className="relative h-52 overflow-hidden w-full max-w-sm rounded-3xl bg-gradient-to-br from-[#061a3c] via-[#24132d] to-[#611231]"
          aria-hidden
        >
          <img
            src={managedImageForGame(gameType, DIRECTOR_GAME_ILLUSTRATION[gameType])}
            alt=""
            className="size-full object-contain"
          />
        </div>
        <h2 className="text-xl font-bold">
          {lang === "ar" ? meta.titleAr : meta.titleEn}
        </h2>
        {player ? (
          <div className="flex items-center gap-2">
            <PlayerBadge player={player} size="sm" />
            <span className="text-sm text-muted-foreground">{player.name}</span>
          </div>
        ) : null}
      </Panel>

      {showBoost ? (
        <FireBoostCard
          fireTokens={boost.fireTokens}
          armed={boost.armed}
          onArm={boost.onArm}
          onDisarm={boost.onDisarm}
          ownerName={player?.name}
        />
      ) : null}

      <AhButton block disabled={disabled} onClick={onStart}>
        {showBoost && boost.armed
          ? t("director_start_round")
          : t("director_start_round")}
      </AhButton>
    </div>
  );
}

/* ------------------------------------------------------------- RoundSummary */

export function RoundSummary({
  gameType,
  wallets,
  players,
  onNext,
  unlimitedBoundary,
  onExtraRound,
  onFinishNight,
  disabled,
}: {
  gameType: DirectorGameType;
  wallets: Record<PlayerSlot, Wallet>;
  players: Record<PlayerSlot, Player>;
  onNext: () => void;
  /** True once every configured round is done in unlimited mode — offers a choice instead of auto-continuing (#40). */
  unlimitedBoundary?: boolean;
  onExtraRound?: () => void;
  onFinishNight?: () => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const meta = DIRECTOR_GAME_META[gameType];
  return (
    <Panel className="animate-rise space-y-4 text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.28em] text-primary/80">
        {t("director_round_completed")}
      </p>
      <AppIcon name={meta.emoji} className="mx-auto size-8" />
      <div className="grid grid-cols-2 gap-3">
        {(["player1", "player2"] as PlayerSlot[]).map((slot) => (
          <div
            key={slot}
            className="flex flex-col items-center gap-1 rounded-2xl border border-border p-3"
          >
            <PlayerBadge player={players[slot]} size="sm" />
            <span className="text-xs font-semibold">{players[slot].name}</span>
            <span className="text-sm font-bold text-gold tabular-nums">
              <Heart className="size-4" aria-hidden />{" "}
              {wallets[slot].love_points}
            </span>
          </div>
        ))}
      </div>
      <div className="grid gap-2 pt-2">
        {unlimitedBoundary ? (
          <>
            <AhButton block disabled={disabled} onClick={onExtraRound}>
              {t("director_extra_round")}
            </AhButton>
            <AhButton
              variant="outline"
              size="md"
              block
              disabled={disabled}
              onClick={onFinishNight}
            >
              {t("director_end_night")}
            </AhButton>
          </>
        ) : (
          <AhButton block disabled={disabled} onClick={onNext}>
            {t("director_next_round")}
          </AhButton>
        )}
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------- GameNightScoreboard */

export function GameNightScoreboard({
  players,
  wallets,
}: {
  players: Record<PlayerSlot, Player>;
  wallets: Record<PlayerSlot, Wallet>;
}) {
  const { t } = useI18n();
  return (
    <Panel className="animate-rise space-y-3">
      <div className="flex items-center justify-between gap-3">
        {(["player1", "player2"] as PlayerSlot[]).map((slot, i) => (
          <div
            key={slot}
            className={cn(
              "flex flex-1 flex-col gap-1",
              i === 1 ? "items-end text-end" : "items-start",
            )}
          >
            <div className="flex items-center gap-2">
              <PlayerBadge player={players[slot]} size="sm" />
              <span className="truncate text-sm font-semibold">
                {players[slot].name}
              </span>
            </div>
            <span className="text-2xl font-bold text-gold tabular-nums">
              {wallets[slot].love_points}
              <span className="ms-1 text-xs font-semibold text-muted-foreground">
                {t("points")}
              </span>
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

/* -------------------------------------------------------------- Unfinished */

export function UnfinishedRound({
  gameType,
  onResume,
  onCancel,
}: {
  gameType: DirectorGameType;
  onResume: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const meta = DIRECTOR_GAME_META[gameType];
  return (
    <Panel className="animate-rise space-y-4 text-center">
      <AppIcon name={meta.emoji} className="mx-auto size-8" />
      <p className="text-base font-bold">{t("director_round_incomplete")}</p>
      <div className="grid gap-2">
        <AhButton block onClick={onResume}>
          {t("director_resume_round")}
        </AhButton>
        <AhButton variant="outline" size="md" block onClick={onCancel}>
          {t("director_cancel_round")}
        </AhButton>
      </div>
    </Panel>
  );
}

/* ------------------------------------------------------------ FinalNightResult */

export function FinalNightResult({
  winner,
  players,
  wallets,
  onPickPrize,
  prizeOptions,
  prizeClaimed,
  onFinishNight,
}: {
  winner: NightWinner;
  players: Record<PlayerSlot, Player>;
  wallets: Record<PlayerSlot, Wallet>;
  onPickPrize: (choice: "scratch" | "command" | "position" | "lucky") => void;
  prizeOptions: {
    key: "scratch" | "command" | "position" | "lucky";
    emoji: string;
    labelKey: string;
  }[];
  prizeClaimed: boolean;
  onFinishNight: () => void;
}) {
  const { t } = useI18n();
  const isTie = "tie" in winner && winner.tie;
  return (
    <div className="animate-scale-in space-y-5">
      <div className="space-y-4 rounded-2xl bg-primary p-6 text-center shadow-elegant">
        <p className="text-label uppercase tracking-[0.28em] text-primary-foreground/70">
          {t("director_night_over")}
        </p>
        <div
          className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-primary-foreground/15"
          aria-hidden
        >
          <Trophy
            className="size-8 text-primary-foreground"
            strokeWidth={1.75}
          />
        </div>
        <h1 className="text-display text-primary-foreground">
          {isTie
            ? t("director_tie")
            : players[(winner as { slot: PlayerSlot }).slot].name}
        </h1>
      </div>

      <GameNightScoreboard players={players} wallets={wallets} />

      <Panel className="space-y-2">
        <p className="text-center text-xs font-bold uppercase tracking-widest text-muted-foreground">
          {t("director_tokens_collected")}
        </p>
        <div className="grid grid-cols-2 gap-3">
          {(["player1", "player2"] as PlayerSlot[]).map((slot) => (
            <div
              key={slot}
              className="rounded-2xl border border-border p-3 text-center text-xs"
            >
              <p className="mb-1 font-semibold">{players[slot].name}</p>
              <p className="tabular-nums">
                <Layers3 className="inline size-4" aria-hidden />{" "}
                {wallets[slot].scratch_tokens} ·{" "}
                <Crown className="inline size-4" aria-hidden />{" "}
                {wallets[slot].command_tokens} ·{" "}
                <Flame className="inline size-4" aria-hidden />{" "}
                {wallets[slot].fire_tokens}
              </p>
            </div>
          ))}
        </div>
      </Panel>

      {!isTie && !prizeClaimed && prizeOptions.length > 0 ? (
        <Panel className="space-y-3 text-center">
          <p className="text-sm font-bold">{t("director_final_prize")}</p>
          <div className="grid gap-2">
            {prizeOptions.map((p) => (
              <AhButton
                key={p.key}
                variant="outline"
                size="md"
                block
                onClick={() => onPickPrize(p.key)}
              >
                <AppIcon name={p.emoji} className="size-4" /> {t(p.labelKey)}
              </AhButton>
            ))}
          </div>
        </Panel>
      ) : null}

      <AhButton
        block
        variant={prizeClaimed || isTie ? "gold" : "ghost"}
        onClick={onFinishNight}
      >
        {t("director_end_night")}
      </AhButton>
    </div>
  );
}
