import { localPlayStorage } from "@/lib/game/localPlayStorage";
import { useCallback, useEffect, useState } from "react";
import { Crown, Sparkles } from "lucide-react";
import { AhButton, Panel } from "./base";
import {
  createCommandNightState,
  dealCommandCandidates,
  loadCommandDeckState,
  loadCommandNightState,
  saveCommandDeckState,
  saveCommandNightState,
  selectCommandCard,
  type CommandCard,
  type CommandDeckState,
  type CommandNightState,
  type CommandSourceFilter,
} from "@/lib/game/commandDeck";
import type { PlayerSlot } from "@/lib/game/types";
import { cn } from "@/lib/utils";

interface CommandRewardSelection {
  version: 1;
  rewardId: string;
  selectedId: string | null;
}

const selectionKey = (rewardId: string) => `after-hours:command-reward:v1:${rewardId}`;

function loadSelection(rewardId: string): CommandRewardSelection {
  const empty: CommandRewardSelection = { version: 1, rewardId, selectedId: null };
  if (typeof window === "undefined") return empty;
  try {
    const raw = localPlayStorage.getItem(selectionKey(rewardId));
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CommandRewardSelection>;
    if (parsed.version !== 1 || parsed.rewardId !== rewardId) return empty;
    return {
      version: 1,
      rewardId,
      selectedId: typeof parsed.selectedId === "string" ? parsed.selectedId : null,
    };
  } catch {
    return empty;
  }
}

function saveSelection(value: CommandRewardSelection | null) {
  if (typeof window === "undefined") return;
  try {
    if (value) localPlayStorage.setItem(selectionKey(value.rewardId), JSON.stringify(value));
    else {
      // no-op: callers that clear know the exact key
    }
  } catch {
    /* keep the selected card in memory */
  }
}

export function CommandRewardPicker({
  sessionId,
  rewardId,
  viewer,
  player1Name,
  player2Name,
  onDone,
}: {
  sessionId: string;
  rewardId: string;
  viewer: PlayerSlot;
  player1Name: string;
  player2Name: string;
  onDone: () => void;
}) {
  const [deck, setDeck] = useState<CommandDeckState | null>(null);
  const [night, setNight] = useState<CommandNightState | null>(null);
  const [source, setSource] = useState<CommandSourceFilter>("all");
  const [candidates, setCandidates] = useState<CommandCard[]>([]);
  const [selected, setSelected] = useState<CommandCard | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const loadedDeck = loadCommandDeckState();
    const loadedNight = loadCommandNightState(sessionId) ?? createCommandNightState(sessionId);
    const saved = loadSelection(rewardId);
    setDeck(loadedDeck);
    setNight(loadedNight);
    if (saved.selectedId) {
      setSelected(loadedDeck.cards.find((card) => card.id === saved.selectedId) ?? null);
    }
    setHydrated(true);
  }, [sessionId, rewardId]);

  const deal = useCallback(
    (filter: CommandSourceFilter) => {
      if (!deck || !night) return;
      const result = dealCommandCandidates(deck, night, viewer, filter, 6);
      setDeck(result.deck);
      setNight(result.night);
      setCandidates(result.cards);
      saveCommandDeckState(result.deck);
      saveCommandNightState(result.night);
    },
    [deck, night, viewer],
  );

  useEffect(() => {
    if (hydrated && deck && night && !selected && candidates.length === 0) deal(source);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  if (!hydrated || !deck || !night) {
    return <Panel className="text-center text-sm text-muted-foreground">جاري تجهيز الكروت…</Panel>;
  }

  if (selected) {
    const ownerName = selected.createdBy === "player1" ? player1Name : player2Name;
    return (
      <Panel className="animate-flip-in space-y-5 rounded-3xl border-2 border-coral/50 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
          <Crown className="size-6" />
        </span>
        <div>
          <p className="text-xs font-bold text-muted-foreground">الحكم المختار · من {ownerName}</p>
          <p className="mt-3 text-xl font-black leading-9">{selected.text}</p>
        </div>
        <AhButton
          block
          onClick={() => {
            try {
              localPlayStorage.removeItem(selectionKey(rewardId));
            } catch {
              /* ignore */
            }
            onDone();
          }}
        >
          تم التنفيذ
        </AhButton>
      </Panel>
    );
  }

  if (deck.cards.filter((card) => card.active).length === 0) {
    return (
      <Panel className="space-y-3 text-center">
        <Crown className="mx-auto size-7 text-plum" />
        <p className="font-black">مفيش أحكام مفعّلة</p>
        <p className="text-sm leading-6 text-muted-foreground">
          أضيفوا أحكامكم من صفحة «بطاقاتنا» وفعّلوا اللي يدخل في السحب العشوائي.
        </p>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1 text-center">
        <p className="text-lg font-black">اختار كارت حكم</p>
        <p className="text-sm text-muted-foreground">
          أي كارت ظهر في المجموعة دي مش هيتعرض تاني في نفس الليلة، حتى لو ما اخترتوش.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(
          [
            ["all", "من الكل"],
            ["mine", "من أحكامي"],
            ["partner", "من أحكام الطرف التاني"],
          ] as [CommandSourceFilter, string][]
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              if (value === source && candidates.length > 0) return;
              setSource(value);
              setCandidates([]);
              window.setTimeout(() => deal(value), 0);
            }}
            className={cn(
              "min-h-11 rounded-xl border px-2 text-[11px] font-bold press",
              source === value ? "border-coral bg-coral/10 text-coral-strong" : "border-border bg-surface",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {candidates.length > 0 ? (
        <div className="grid grid-cols-2 gap-3" role="group" aria-label="بطاقات أحكام مقلوبة">
          {candidates.map((card, index) => (
            <button
              key={card.id}
              type="button"
              aria-label={`كارت حكم ${index + 1}`}
              onClick={() => {
                const result = selectCommandCard(deck, night, card.id);
                if (!result.card) return;
                const selection: CommandRewardSelection = {
                  version: 1,
                  rewardId,
                  selectedId: result.card.id,
                };
                setDeck(result.deck);
                setNight(result.night);
                setSelected(result.card);
                saveCommandDeckState(result.deck);
                saveCommandNightState(result.night);
                saveSelection(selection);
              }}
              className="relative aspect-[4/5] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum p-3 text-primary-foreground shadow-elegant press transition-transform enabled:hover:-translate-y-1"
            >
              <span className="absolute inset-2 rounded-xl border border-coral/50" />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-12 place-items-center rounded-full border border-coral/50 text-coral">
                  <Sparkles className="size-5" />
                </span>
              </span>
              <span className="absolute inset-x-3 bottom-3 text-center text-[10px] font-bold text-primary-foreground/70">
                حكم {index + 1}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Panel className="space-y-2 text-center">
          <p className="font-bold">مفيش كروت جديدة من المصدر ده الليلة.</p>
          <p className="text-sm text-muted-foreground">اختار مصدر تاني أو استخدم «حكم خاص» في جولة تانية.</p>
        </Panel>
      )}
    </div>
  );
}
