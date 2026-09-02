import { useCallback, useEffect, useMemo, useState } from "react";
import { Crown, MessageCircleMore, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { AhButton, Panel } from "./base";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  createCommandNightState,
  dealCommandCandidates,
  deleteCommandCard,
  loadCommandDeckState,
  loadCommandNightState,
  saveCommandDeckState,
  saveCommandNightState,
  selectCommandCard,
  toggleCommandCard,
  upsertCommandCard,
  type CommandCard,
  type CommandDeckState,
  type CommandIntensity,
  type CommandNightState,
  type CommandSourceFilter,
} from "@/lib/game/commandDeck";
import type { PlayerSlot } from "@/lib/game/types";
import { cn } from "@/lib/utils";

interface Draft {
  id?: string;
  text: string;
  createdBy: PlayerSlot;
  intensity: CommandIntensity;
  active: boolean;
}

const emptyDraft: Draft = {
  text: "",
  createdBy: "player1",
  intensity: "bold",
  active: true,
};

export function CommandDeckManager({
  player1Name,
  player2Name,
}: {
  player1Name: string;
  player2Name: string;
}) {
  const [deck, setDeck] = useState<CommandDeckState | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => setDeck(loadCommandDeckState()), []);
  useEffect(() => {
    if (deck) saveCommandDeckState(deck);
  }, [deck]);

  const counts = useMemo(() => {
    const cards = deck?.cards ?? [];
    return {
      total: cards.length,
      p1: cards.filter((card) => card.createdBy === "player1").length,
      p2: cards.filter((card) => card.createdBy === "player2").length,
    };
  }, [deck?.cards]);

  if (!deck) return null;

  return (
    <section className="space-y-4 pt-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-black">بطاقات الأحكام</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            كل طرف يضيف الأحكام اللي نفسه فيها. أثناء اللعب ممكن يظهر 6 كروت مقلوبة ويتسحب حكم عشوائي من أحكام أي طرف.
          </p>
        </div>
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-plum text-primary-foreground">
          <Crown className="size-5" />
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="الكل" value={counts.total} />
        <Stat label={player1Name} value={counts.p1} />
        <Stat label={player2Name} value={counts.p2} />
      </div>

      <AhButton block size="md" onClick={() => setDraft({ ...emptyDraft })}>
        <Plus className="size-4" />
        أضف حكم
      </AhButton>

      {deck.cards.length === 0 ? (
        <Panel className="text-center">
          <p className="font-bold">لسه مفيش أحكام محفوظة</p>
          <p className="mt-1 text-sm text-muted-foreground">
            أضفوا الأحكام من هنا، وكل حكم يفضل منسوب للطرف اللي كتبه.
          </p>
        </Panel>
      ) : (
        <div className="space-y-2">
          {deck.cards.map((card) => (
            <CommandItem
              key={card.id}
              card={card}
              ownerName={card.createdBy === "player1" ? player1Name : player2Name}
              onToggle={() => setDeck(toggleCommandCard(deck, card.id))}
              onEdit={() =>
                setDraft({
                  id: card.id,
                  text: card.text,
                  createdBy: card.createdBy,
                  intensity: card.intensity,
                  active: card.active,
                })
              }
              onDelete={() => setDeck(deleteCommandCard(deck, card.id))}
            />
          ))}
        </div>
      )}

      <Sheet open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
        <SheetContent side="bottom" className="max-h-[92vh] overflow-y-auto rounded-t-3xl border-border bg-popover">
          <SheetHeader>
            <SheetTitle className="text-start">{draft?.id ? "عدّل الحكم" : "أضف حكم جديد"}</SheetTitle>
          </SheetHeader>
          {draft ? (
            <div className="space-y-4 pb-6">
              <div className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">الحكم</p>
                <Textarea
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                  placeholder="اكتب الحكم بالطريقة اللي انت عاوزها..."
                  className="min-h-28 rounded-2xl border-border bg-surface"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">مين صاحب الحكم؟</p>
                <div className="grid grid-cols-2 gap-2">
                  <Choice
                    active={draft.createdBy === "player1"}
                    onClick={() => setDraft({ ...draft, createdBy: "player1" })}
                  >
                    {player1Name}
                  </Choice>
                  <Choice
                    active={draft.createdBy === "player2"}
                    onClick={() => setDraft({ ...draft, createdBy: "player2" })}
                  >
                    {player2Name}
                  </Choice>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-muted-foreground">درجة الجرأة</p>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ["romantic", "خفيف"],
                      ["bold", "جريء"],
                      ["very_bold", "جريء جدًا"],
                    ] as [CommandIntensity, string][]
                  ).map(([value, label]) => (
                    <Choice
                      key={value}
                      active={draft.intensity === value}
                      onClick={() => setDraft({ ...draft, intensity: value })}
                    >
                      {label}
                    </Choice>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-border bg-surface p-4">
                <span className="text-sm font-bold">يدخل في السحب العشوائي</span>
                <Switch
                  checked={draft.active}
                  onCheckedChange={(active) => setDraft({ ...draft, active })}
                />
              </div>

              <AhButton
                block
                disabled={draft.text.trim().length === 0}
                onClick={() => {
                  const next = upsertCommandCard(deck, {
                    ...(draft.id ? { id: draft.id } : {}),
                    text: draft.text,
                    createdBy: draft.createdBy,
                    intensity: draft.intensity,
                    active: draft.active,
                  });
                  setDeck(next);
                  setDraft(null);
                }}
              >
                حفظ الحكم
              </AhButton>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>
    </section>
  );
}

export function CommandRewardPicker({
  sessionId,
  viewer,
  player1Name,
  player2Name,
  onDone,
}: {
  sessionId: string;
  viewer: PlayerSlot;
  player1Name: string;
  player2Name: string;
  onDone?: () => void;
}) {
  const [deck, setDeck] = useState<CommandDeckState | null>(null);
  const [night, setNight] = useState<CommandNightState | null>(null);
  const [source, setSource] = useState<CommandSourceFilter>("all");
  const [candidates, setCandidates] = useState<CommandCard[]>([]);
  const [selected, setSelected] = useState<CommandCard | null>(null);

  useEffect(() => {
    setDeck(loadCommandDeckState());
    setNight(loadCommandNightState(sessionId) ?? createCommandNightState(sessionId));
  }, [sessionId]);

  const deal = useCallback(
    (nextSource: CommandSourceFilter = source) => {
      if (!deck || !night) return;
      const result = dealCommandCandidates(deck, night, viewer, nextSource, 6);
      setDeck(result.deck);
      setNight(result.night);
      setCandidates(result.cards);
      saveCommandDeckState(result.deck);
      saveCommandNightState(result.night);
      setSelected(null);
    },
    [deck, night, viewer, source],
  );

  useEffect(() => {
    if (deck && night && candidates.length === 0 && !selected) deal(source);
    // deal is intentionally triggered only when the hydrated picker has no visible hand.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck !== null, night !== null]);

  if (!deck || !night) {
    return <Panel className="text-center text-sm text-muted-foreground">جاري تجهيز الكروت…</Panel>;
  }

  if (selected) {
    const ownerName = selected.createdBy === "player1" ? player1Name : player2Name;
    return (
      <Panel className="animate-flip-in space-y-5 rounded-3xl border-2 border-coral/50 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
          <Crown className="size-6" />
        </div>
        <div>
          <p className="text-xs font-bold text-muted-foreground">الحكم المختار · من {ownerName}</p>
          <p className="mt-3 text-xl font-black leading-9">{selected.text}</p>
        </div>
        <div className="grid gap-2">
          <AhButton block onClick={onDone}>تم التنفيذ</AhButton>
          <AhButton
            variant="outline"
            block
            onClick={() => {
              setCandidates([]);
              setSelected(null);
            }}
          >
            اسحب حكم تاني
          </AhButton>
        </div>
      </Panel>
    );
  }

  const activeCount = deck.cards.filter((card) => card.active).length;
  if (activeCount === 0) {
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
      <div className="space-y-2 text-center">
        <p className="text-lg font-black">اختار كارت حكم</p>
        <p className="text-sm text-muted-foreground">
          كل كارت ظهر قدامك هنا مش هيظهر تاني في نفس الليلة حتى لو ما اخترتوش.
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
                setDeck(result.deck);
                setNight(result.night);
                setSelected(result.card);
                saveCommandDeckState(result.deck);
                saveCommandNightState(result.night);
              }}
              className="group relative aspect-[4/5] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum p-3 text-primary-foreground shadow-elegant press transition-transform enabled:hover:-translate-y-1"
            >
              <span className="absolute inset-2 rounded-xl border border-coral/50" />
              <span className="absolute inset-0 grid place-items-center">
                <span className="grid size-12 place-items-center rounded-full border border-coral/50 text-coral">
                  <Sparkles className="size-5" />
                </span>
              </span>
              <span className="absolute bottom-3 inset-x-3 text-center text-[10px] font-bold text-primary-foreground/70">
                حكم {index + 1}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <Panel className="space-y-3 text-center">
          <p className="font-bold">مفيش كروت جديدة متاحة بالاختيار ده الليلة.</p>
          <p className="text-sm text-muted-foreground">
            جرّب مصدر تاني، أو كمّل بحكم خاص مباشر.
          </p>
        </Panel>
      )}
    </div>
  );
}

export function CustomVerbalCommand({ onDone }: { onDone?: () => void }) {
  return (
    <Panel className="animate-rise space-y-4 rounded-3xl border-2 border-coral/40 text-center">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-coral/12 text-coral-strong">
        <MessageCircleMore className="size-6" />
      </span>
      <div>
        <p className="text-lg font-black">حكم خاص</p>
        <p className="mt-2 text-sm leading-7 text-muted-foreground">
          الحكم ده مش بيتحفظ ومش محتاج كارت. قول طلبك مباشرة للطرف التاني، وهو يقرر ينفذه أو يتخطاه.
        </p>
      </div>
      {onDone ? <AhButton block onClick={onDone}>تمام</AhButton> : null}
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Panel className="p-3 text-center">
      <p className="text-xl font-black tabular-nums">{value}</p>
      <p className="truncate text-[11px] text-muted-foreground">{label}</p>
    </Panel>
  );
}

function CommandItem({
  card,
  ownerName,
  onToggle,
  onEdit,
  onDelete,
}: {
  card: CommandCard;
  ownerName: string;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Panel className={cn("space-y-3 p-4", !card.active && "opacity-55")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-6">{card.text}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
            <span>{ownerName}</span>
            <span>•</span>
            <span>{intensityLabel(card.intensity)}</span>
          </div>
        </div>
        <Switch checked={card.active} onCheckedChange={onToggle} aria-label="تفعيل الحكم" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <AhButton variant="outline" size="sm" block onClick={onEdit}>
          <Pencil className="size-4" />
          تعديل
        </AhButton>
        <AhButton variant="danger" size="sm" block onClick={onDelete}>
          <Trash2 className="size-4" />
          حذف
        </AhButton>
      </div>
    </Panel>
  );
}

function Choice({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-xl border px-3 text-sm font-bold press",
        active ? "border-coral bg-coral/10 text-coral-strong" : "border-border bg-surface",
      )}
    >
      {children}
    </button>
  );
}

function intensityLabel(value: CommandIntensity) {
  if (value === "romantic") return "خفيف";
  if (value === "bold") return "جريء";
  return "جريء جدًا";
}
