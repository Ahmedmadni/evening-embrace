import { useCallback, useEffect, useState } from "react";
import { Crown, Images, MessageCircleMore, Sparkles } from "lucide-react";
import { AhButton, Panel } from "./base";
import { CommandRewardPicker, CustomVerbalCommand } from "./commandCards";
import { PositionHandGrid, PositionImageError, PositionRevealCard } from "./positions";
import {
  activePositionIds,
  consumeCandidate,
  loadPositionDeckState,
  peekCandidateHand,
  savePositionDeckState,
  type PositionCard,
  type PositionDeckState,
} from "@/lib/game/positionDeck";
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
  winner,
  player1Name,
  player2Name,
  onDone,
}: {
  type: RewardExperienceType;
  sessionId: string;
  winner: PlayerSlot;
  player1Name: string;
  player2Name: string;
  onDone: () => void;
}) {
  if (type === "command_cards") {
    return (
      <CommandRewardPicker
        sessionId={sessionId}
        viewer={winner}
        player1Name={player1Name}
        player2Name={player2Name}
        onDone={onDone}
      />
    );
  }
  if (type === "custom_command") return <CustomVerbalCommand onDone={onDone} />;
  return <PositionRewardPicker sessionId={sessionId} onDone={onDone} />;
}

interface PositionOfferState {
  version: 1;
  sessionId: string;
  offeredIds: number[];
}

const offerKey = (sessionId: string) => `after-hours:position-reward-offers:v1:${sessionId}`;

function loadOfferState(sessionId: string): PositionOfferState {
  if (typeof window === "undefined") return { version: 1, sessionId, offeredIds: [] };
  try {
    const raw = window.localStorage.getItem(offerKey(sessionId));
    if (!raw) return { version: 1, sessionId, offeredIds: [] };
    const parsed = JSON.parse(raw) as Partial<PositionOfferState>;
    if (parsed.version !== 1 || parsed.sessionId !== sessionId || !Array.isArray(parsed.offeredIds)) {
      return { version: 1, sessionId, offeredIds: [] };
    }
    return { version: 1, sessionId, offeredIds: parsed.offeredIds.filter((id) => typeof id === "number") };
  } catch {
    return { version: 1, sessionId, offeredIds: [] };
  }
}

function saveOfferState(state: PositionOfferState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(offerKey(state.sessionId), JSON.stringify(state));
  } catch {
    /* no-repeat state remains in memory for this view */
  }
}

function PositionRewardPicker({ sessionId, onDone }: { sessionId: string; onDone: () => void }) {
  const [deck, setDeck] = useState<PositionDeckState | null>(null);
  const [offer, setOffer] = useState<PositionOfferState | null>(null);
  const [candidates, setCandidates] = useState<number[]>([]);
  const [selected, setSelected] = useState<PositionCard | null>(null);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setDeck(loadPositionDeckState());
    setOffer(loadOfferState(sessionId));
  }, [sessionId]);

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
    if (deck && offer && candidates.length === 0 && !selected) deal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck !== null, offer !== null]);

  if (!deck || !offer) {
    return <Panel className="text-center text-sm text-muted-foreground">جاري تجهيز الكروت…</Panel>;
  }

  if (selected) {
    return (
      <div className="space-y-4">
        {imageError ? (
          <PositionImageError onRetry={() => setImageError(false)} />
        ) : (
          <PositionRevealCard card={selected} onError={() => setImageError(true)} />
        )}
        <AhButton block onClick={onDone}>تم التنفيذ</AhButton>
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
          setDeck(consumed.state);
          setSelected(consumed.card);
          savePositionDeckState(consumed.state);
        }}
      />
    </div>
  );
}
