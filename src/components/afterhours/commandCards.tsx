import { useEffect, useMemo, useState } from "react";
import { Crown, Pencil, Plus, Trash2 } from "lucide-react";
import { AhButton, Panel } from "./base";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  deleteCommandCard,
  loadCommandDeckState,
  saveCommandDeckState,
  toggleCommandCard,
  upsertCommandCard,
  type CommandCard,
  type CommandDeckState,
  type CommandIntensity,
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
