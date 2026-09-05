import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { useCallback, useEffect, useState } from "react";
import { Crown, Images, MessageCircleMore, Pause, Play, Sparkles, Timer } from "lucide-react";
import { AhButton, Panel } from "./base";
import { CustomVerbalCommand } from "./commandCards";
import { CommandRewardPicker } from "./commandRewardPicker";
import { PositionHandGrid, PositionImageError, PositionRevealCard } from "./positions";
import {
  activePositionIds,
  consumeCandidate,
  loadPositionDeckState,
  peekCandidateHand,
  savePositionDeckState,
  toPositionCard,
  type PositionCard,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
import {
  appendPositionHistoryEntry,
  type PositionHistoryEntry,
} from "@/lib/game/positionHistory";
import type { PositionRating } from "@/lib/game/positionNight";
import type { PlayerSlot } from "@/lib/game/types";
import { cn } from "@/lib/utils";

export type RewardExperienceType = "position_cards" | "command_cards" | "custom_command";

export function RewardExperienceChoice({
  selected,
  onSelect,
}: {
  selected: RewardExperienceType | null;
  onSelect: (type: RewardExperienceType) => void;
}) {
  const items: {
    type: RewardExperienceType;
    title: string;
    body: string;
    Icon: typeof Images;
  }[] = [
    {
      type: "position_cards",
      title: "بطاقات الوضعيات",
      body: "اختار كارت مقلوب وخلي الحظ يحدد اختيارك.",
      Icon: Images,
    },
    {
      type: "command_cards",
      title: "بطاقات الأحكام",
      body: "6 كروت نصية من الأحكام اللي ضفتوها بنفسكم.",
      Icon: Crown,
    },
    {
      type: "custom_command",
      title: "حكم خاص",
      body: "قول طلبك للطرف التاني مباشرة من غير ما يتسجل.",
      Icon: MessageCircleMore,
    },
  ];

  return (
    <div className="space-y-3 text-start">
      <div className="space-y-1 text-center">
        <p className="text-h3">اختار مكافأتك</p>
        <p className="text-caption">الفوز يفتح لك اختيار واحد للجولة دي.</p>
      </div>
      <div className="grid gap-3">
        {items.map(({ type, title, body, Icon }) => (
          <button
            key={type}
            type="button"
            onClick={() => onSelect(type)}
            className={cn(
              "flex items-center gap-4 rounded-3xl border-2 p-4 text-start press active:press-active",
              selected === type
                ? "border-coral bg-coral/10 shadow-accent"
                : "border-plum/15 bg-surface hover:border-coral/60",
            )}
          >
            <span
              className={cn(
                "grid size-14 shrink-0 place-items-center rounded-2xl border-2",
                selected === type
                  ? "border-coral-strong bg-coral text-primary-foreground"
                  : "border-plum/20 bg-cream text-plum",
              )}
            >
              <Icon className="size-7" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-base font-bold">{title}</span>
              <span className="block text-caption">{body}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function WinnerRewardExperience({
  type,
  sessionId,
  rewardId = sessionId,
  winner,
  player1Name,
  player2Name,
  coupleId = null,
  historySource = "board_reward",
  onDone,
}: {
  type: RewardExperienceType;
  sessionId: string;
  rewardId?: string;
  winner: PlayerSlot;
  player1Name: string;
  player2Name: string;
  coupleId?: string | null;
  historySource?: PositionHistoryEntry["source"];
  onDone: () => void;
}) {
  if (type === "command_cards") {
    return (
      <CommandRewardPicker
        sessionId={sessionId}
        rewardId={rewardId}
        viewer={winner}
        player1Name={player1Name}
        player2Name={player2Name}
        onDone={onDone}
      />
    );
  }
  if (type === "custom_command") return <CustomVerbalCommand onDone={onDone} />;
  return (
    <PositionRewardPicker
      sessionId={sessionId}
      rewardId={rewardId}
      coupleId={coupleId}
      playerNames={[player1Name, player2Name]}
      historySource={historySource}
      onDone={onDone}
    />
  );
}

interface PositionOfferState {
  version: 1;
  sessionId: string;
  offeredIds: number[];
}

interface PositionRewardState {
  version: 1;
  rewardId: string;
  selectedId: number | null;
  runningSince: string | null;
  accumulatedMs: number;
}

const offerKey = (sessionId: string) => `after-hours:position-reward-offers:v1:${sessionId}`;
const rewardKey = (rewardId: string) => `after-hours:position-reward:v1:${rewardId}`;

function loadOfferState(sessionId: string): PositionOfferState {
  if (typeof window === "undefined") return { version: 1, sessionId, offeredIds: [] };
  try {
    const raw = localPlayStorage.getItem(offerKey(sessionId));
    if (!raw) return { version: 1, sessionId, offeredIds: [] };
    const parsed = JSON.parse(raw) as Partial<PositionOfferState>;
    if (parsed.version !== 1 || parsed.sessionId !== sessionId || !Array.isArray(parsed.offeredIds)) {
      return { version: 1, sessionId, offeredIds: [] };
    }
    return {
      version: 1,
      sessionId,
      offeredIds: parsed.offeredIds.filter((id) => typeof id === "number"),
    };
  } catch {
    return { version: 1, sessionId, offeredIds: [] };
  }
}

function saveOfferState(state: PositionOfferState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(offerKey(state.sessionId), JSON.stringify(state));
  } catch {
    /* no-repeat state remains in memory for this view */
  }
}

function loadPositionRewardState(rewardId: string): PositionRewardState {
  const empty: PositionRewardState = {
    version: 1,
    rewardId,
    selectedId: null,
    runningSince: null,
    accumulatedMs: 0,
  };
  if (typeof window === "undefined") return empty;
  try {
    const raw = localPlayStorage.getItem(rewardKey(rewardId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<PositionRewardState>;
    if (parsed.version !== 1 || parsed.rewardId !== rewardId) return empty;
    return {
      version: 1,
      rewardId,
      selectedId: typeof parsed.selectedId === "number" ? parsed.selectedId : null,
      runningSince: typeof parsed.runningSince === "string" ? parsed.runningSince : null,
      accumulatedMs:
        typeof parsed.accumulatedMs === "number" ? Math.max(0, parsed.accumulatedMs) : 0,
    };
  } catch {
    return empty;
  }
}

function savePositionRewardState(state: PositionRewardState) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.setItem(rewardKey(state.rewardId), JSON.stringify(state));
  } catch {
    /* keep current reward in memory */
  }
}

function clearPositionRewardState(rewardId: string) {
  if (typeof window === "undefined") return;
  try {
    localPlayStorage.removeItem(rewardKey(rewardId));
  } catch {
    /* ignore */
  }
}

const RATING_OPTIONS: { rating: Exclude<PositionRating, null>; label: string }[] = [
  { rating: "love", label: "عجبتنا جدًا" },
  { rating: "good", label: "حلوة" },
  { rating: "okay", label: "عادية" },
  { rating: "skip", label: "مش بتاعتنا" },
];

function PositionRewardPicker({
  sessionId,
  rewardId,
  coupleId,
  playerNames,
  historySource,
  onDone,
}: {
  sessionId: string;
  rewardId: string;
  coupleId: string | null;
  playerNames: [string, string];
  historySource: PositionHistoryEntry["source"];
  onDone: () => void;
}) {
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [offer, setOffer] = useState<PositionOfferState | null>(null);
  const [reward, setReward] = useState<PositionRewardState | null>(null);
  const [candidates, setCandidates] = useState<number[]>([]);
  const [selected, setSelected] = useState<PositionCard | null>(null);
  const [imageError, setImageError] = useState(false);
  const [, tick] = useState(0);

  useEffect(() => {
    setDeck(loadPositionDeckState());
    setOffer(loadOfferState(sessionId));
    const savedReward = loadPositionRewardState(rewardId);
    setReward(savedReward);
    if (savedReward.selectedId !== null) setSelected(toPositionCard(savedReward.selectedId));
  }, [sessionId, rewardId]);

  useEffect(() => {
    if (!reward?.runningSince) return;
    const id = window.setInterval(() => tick((value) => value + 1), 250);
    return () => window.clearInterval(id);
  }, [reward?.runningSince]);

  const deal = useCallback(() => {
    if (!deck || !offer) return;
    const peeked = peekCandidateHand(deck, activePositionIds().length);
    const seen = new Set(offer.offeredIds);
    const ids = peeked.state.remainingIds.filter((id) => !seen.has(id)).slice(0, 6);
    const nextOffer = {
      ...offer,
      offeredIds: Array.from(new Set([...offer.offeredIds, ...ids])),
    };
    setDeck(peeked.state);
    setOffer(nextOffer);
    setCandidates(ids);
    savePositionDeckState(peeked.state);
    saveOfferState(nextOffer);
  }, [deck, offer]);

  useEffect(() => {
    if (deck && offer && reward && candidates.length === 0 && !selected) deal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck !== null, offer !== null, reward !== null]);

  if (!deck || !offer || !reward) {
    return <Panel className="text-center text-sm text-muted-foreground">جاري تجهيز الكروت…</Panel>;
  }

  if (selected) {
    const elapsed =
      reward.accumulatedMs +
      (reward.runningSince
        ? Math.max(0, Date.now() - new Date(reward.runningSince).getTime())
        : 0);

    const finishWithRating = (rating: Exclude<PositionRating, null>) => {
      const completedAt = new Date().toISOString();
      appendPositionHistoryEntry({
        id: `${rewardId}:${selected.id}`,
        positionId: selected.id,
        sessionId,
        coupleId,
        playerNames,
        source: historySource,
        durationMs: elapsed,
        rating,
        favorite: rating === "love",
        repeat: rating === "love" || rating === "good",
        completedAt,
      });
      clearPositionRewardState(rewardId);
      onDone();
    };

    return (
      <div className="space-y-4">
        {imageError ? (
          <PositionImageError onRetry={() => setImageError(false)} />
        ) : (
          <PositionRevealCard card={selected} onError={() => setImageError(true)} />
        )}

        <Panel className="space-y-4 text-center">
          <div className="flex items-center justify-center gap-2">
            <Timer className="size-5 text-coral" />
            <span className="text-3xl font-black tabular-nums">{formatDuration(elapsed)}</span>
          </div>
          {reward.runningSince ? (
            <AhButton
              variant="outline"
              block
              onClick={() => {
                const now = new Date();
                const extra = Math.max(
                  0,
                  now.getTime() - new Date(reward.runningSince!).getTime(),
                );
                const next = {
                  ...reward,
                  runningSince: null,
                  accumulatedMs: reward.accumulatedMs + extra,
                };
                setReward(next);
                savePositionRewardState(next);
              }}
            >
              <Pause className="size-4" /> وقف مؤقت
            </AhButton>
          ) : (
            <AhButton
              block
              onClick={() => {
                const next = { ...reward, runningSince: new Date().toISOString() };
                setReward(next);
                savePositionRewardState(next);
              }}
            >
              <Play className="size-4" /> {reward.accumulatedMs > 0 ? "كمّل المؤقت" : "ابدأ المؤقت"}
            </AhButton>
          )}
        </Panel>

        <div className="grid grid-cols-2 gap-2">
          {RATING_OPTIONS.map(({ rating, label }) => (
            <AhButton
              key={rating}
              variant="outline"
              size="sm"
              block
              onClick={() => finishWithRating(rating)}
            >
              {label}
            </AhButton>
          ))}
        </div>
      </div>
    );
  }

  if (candidates.length === 0) {
    return (
      <Panel className="space-y-3 text-center">
        <Sparkles className="mx-auto size-7 text-coral" />
        <p className="font-black">مفيش كروت جديدة متاحة الليلة.</p>
        <p className="text-sm text-muted-foreground">
          الكروت اللي ظهرت قبل كده في نفس الليلة متقفلة من التكرار، حتى لو ما تمش اختيارها.
        </p>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-lg font-black">اختار كارت وضعية</p>
        <p className="mt-1 text-sm text-muted-foreground">
          أي كارت ظهر في المجموعة دي مش هيظهر تاني في نفس الليلة.
        </p>
      </div>
      <PositionHandGrid
        key={candidates.join("-")}
        count={candidates.length}
        onSelect={(index) => {
          const id = candidates[index];
          if (id === undefined) return;
          const consumed = consumeCandidate(deck, id);
          const nextReward = { ...reward, selectedId: id };
          setDeck(consumed.state);
          setSelected(consumed.card);
          setReward(nextReward);
          savePositionDeckState(consumed.state);
          savePositionRewardState(nextReward);
        }}
      />
    </div>
  );
}

function formatDuration(ms: number) {
  const totalSeconds = Math.floor(Math.max(0, ms) / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}
