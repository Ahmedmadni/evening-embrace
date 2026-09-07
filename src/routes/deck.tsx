import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Clock, Plus, ShieldCheck, X } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  EmptyState,
  Panel,
  Pill,
  Screen,
  ScreenHeader,
} from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { AppIcon } from "@/components/afterhours/appIcon";
import { CommandDeckManager } from "@/components/afterhours/commandCards";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { CATEGORY_EMOJI, LEVELS, PREFERENCE_CATEGORIES } from "@/lib/game/constants";
import { cardStatusKey, useStore } from "@/lib/game/store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type {
  ApprovalStatus,
  GameLevel,
  PlayerSlot,
  PreferenceCategory,
  PrivateDeckCard,
} from "@/lib/game/types";

export const Route = createFileRoute("/deck")({
  head: () => ({
    meta: [
      { title: "كروتنا الخاصة — AFTER HOURS" },
      {
        name: "description",
        content: "كروت خاصة ليكم ما تدخلش اللعب غير بعد موافقة الطرفين كل واحد لوحده.",
      },
      { property: "og:title", content: "كروتنا الخاصة — AFTER HOURS" },
      { property: "og:description", content: "كروت خاصة بموافقة متبادلة." },
    ],
  }),
  component: DeckPage,
});

interface Draft {
  id?: string;
  title: string;
  short_description: string;
  category: PreferenceCategory;
  intensity: GameLevel;
  created_by: PlayerSlot;
  active: boolean;
}

const emptyDraft: Draft = {
  title: "",
  short_description: "",
  category: "romance",
  intensity: "romantic",
  created_by: "player1",
  active: true,
};

function DeckPage() {
  const { state, hydrated, upsertCard, deleteCard, toggleCardActive, setCardApproval } = useStore();
  const { t, lang } = useI18n();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewer, setReviewer] = useState<PlayerSlot | null>(null);
  const [reviewReady, setReviewReady] = useState(false);

  if (!hydrated) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const players = state.players;
  const p1Name = players?.player1.name ?? t("player1");
  const p2Name = players?.player2.name ?? t("player2");

  const resetReview = () => {
    setReviewOpen(false);
    setReviewer(null);
    setReviewReady(false);
  };

  return (
    <>
      <Screen>
        <div className="space-y-7">
          <div className="space-y-5">
            <ScreenHeader
              eyebrow={lang === "ar" ? "خاص بيكم" : "PRIVATE"}
              title={lang === "ar" ? "كروتنا الخاصة" : t("deck_title")}
              subtitle={
                lang === "ar"
                  ? "كل كارت لازم الطرفين يوافقوا عليه، والمراجعة بتظهر لكل واحد لوحده."
                  : t("deck_sub")
              }
            />

            <div className="grid grid-cols-2 gap-2">
              <AhButton block size="md" onClick={() => setDraft({ ...emptyDraft })}>
                <Plus className="size-4" strokeWidth={2.5} aria-hidden />
                {lang === "ar" ? "كارت جديد" : t("add_card")}
              </AhButton>
              <AhButton
                block
                size="md"
                variant="outline"
                disabled={state.deck.length === 0}
                onClick={() => setReviewOpen(true)}
              >
                <ShieldCheck className="size-4" strokeWidth={2.25} aria-hidden />
                {lang === "ar" ? "مراجعة خاصة" : "Private review"}
              </AhButton>
            </div>

            {state.deck.length === 0 ? (
              <EmptyState emoji="LockKeyhole" title={t("deck_empty")} body={t("deck_empty_sub")} />
            ) : (
              <div className="grid gap-3">
                {state.deck.map((card) => (
                  <DeckCardItem
                    key={card.id}
                    card={card}
                    p1Name={p1Name}
                    p2Name={p2Name}
                    onEdit={() =>
                      setDraft({
                        id: card.id,
                        title: card.title,
                        short_description: card.short_description,
                        category: card.category,
                        intensity: card.intensity,
                        created_by: card.created_by,
                        active: card.active,
                      })
                    }
                    onDelete={() => setPendingDelete(card.id)}
                    onToggleActive={() => toggleCardActive(card.id)}
                  />
                ))}
              </div>
            )}
          </div>

          <div className="border-t border-border pt-6">
            <CommandDeckManager player1Name={p1Name} player2Name={p2Name} />
          </div>
        </div>
      </Screen>

      <Sheet open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
        <SheetContent
          side="bottom"
          className="max-h-[92vh] overflow-y-auto rounded-t-3xl border-border bg-popover"
        >
          <SheetHeader>
            <SheetTitle className="text-start">
              {draft?.id ? t("edit_card") : t("add_card")}
            </SheetTitle>
          </SheetHeader>
          {draft ? (
            <div className="space-y-4 pb-6">
              <Field label={t("card_title")}>
                <Input
                  value={draft.title}
                  onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                  className="min-h-12 rounded-2xl border-border bg-surface/50"
                />
              </Field>
              <Field label={t("card_desc")}>
                <Textarea
                  value={draft.short_description}
                  onChange={(event) =>
                    setDraft({ ...draft, short_description: event.target.value })
                  }
                  className="min-h-24 rounded-2xl border-border bg-surface/50"
                />
              </Field>
              <Field label={t("card_category")}>
                <div className="flex flex-wrap gap-2">
                  {PREFERENCE_CATEGORIES.map((category) => (
                    <Chip
                      key={category}
                      selected={draft.category === category}
                      onClick={() => setDraft({ ...draft, category })}
                    >
                      <AppIcon name={CATEGORY_EMOJI[category]} className="me-1 inline size-4" /> {t(`cat_${category}`)}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label={t("card_intensity")}>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((level) => (
                    <Chip
                      key={level.key}
                      selected={draft.intensity === level.key}
                      onClick={() => setDraft({ ...draft, intensity: level.key })}
                    >
                      <AppIcon name={level.icon} className="me-1 inline size-4" /> {t(`level_${level.key}`)}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label={lang === "ar" ? "مين كتب الكارت؟" : t("couple_names")}>
                <div className="flex gap-2">
                  {(["player1", "player2"] as PlayerSlot[]).map((slot) => (
                    <Chip
                      key={slot}
                      selected={draft.created_by === slot}
                      onClick={() => setDraft({ ...draft, created_by: slot })}
                    >
                      {slot === "player1" ? p1Name : p2Name}
                    </Chip>
                  ))}
                </div>
              </Field>
              <div className="flex items-center justify-between rounded-2xl border border-border bg-surface/40 p-4">
                <span className="text-sm font-semibold">{t("card_active")}</span>
                <Switch
                  checked={draft.active}
                  onCheckedChange={(value) => setDraft({ ...draft, active: value })}
                />
              </div>
              <AhButton
                block
                disabled={draft.title.trim().length === 0}
                onClick={() => {
                  const payload: Parameters<typeof upsertCard>[0] = {
                    title: draft.title.trim(),
                    short_description: draft.short_description.trim(),
                    category: draft.category,
                    intensity: draft.intensity,
                    created_by: draft.created_by,
                    active: draft.active,
                  };
                  if (draft.id) payload.id = draft.id;
                  upsertCard(payload);
                  setDraft(null);
                }}
              >
                {t("save")}
              </AhButton>
            </div>
          ) : null}
        </SheetContent>
      </Sheet>

      <PrivateApprovalReview
        open={reviewOpen}
        reviewer={reviewer}
        ready={reviewReady}
        cards={state.deck}
        p1Name={p1Name}
        p2Name={p2Name}
        onOpenChange={(open) => {
          if (!open) resetReview();
          else setReviewOpen(true);
        }}
        onChooseReviewer={(slot) => {
          setReviewer(slot);
          setReviewReady(false);
        }}
        onReady={() => setReviewReady(true)}
        onDecision={(cardId, slot, status) => setCardApproval(cardId, slot, status)}
        onDone={resetReview}
      />

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        title={t("delete_card_confirm")}
        body={t("delete_card_body")}
        confirmLabel={t("delete_card")}
        destructive
        onConfirm={() => {
          if (pendingDelete) deleteCard(pendingDelete);
          setPendingDelete(null);
        }}
      />
      <BottomNavigation />
    </>
  );
}

function PrivateApprovalReview({
  open,
  reviewer,
  ready,
  cards,
  p1Name,
  p2Name,
  onOpenChange,
  onChooseReviewer,
  onReady,
  onDecision,
  onDone,
}: {
  open: boolean;
  reviewer: PlayerSlot | null;
  ready: boolean;
  cards: PrivateDeckCard[];
  p1Name: string;
  p2Name: string;
  onOpenChange: (open: boolean) => void;
  onChooseReviewer: (slot: PlayerSlot) => void;
  onReady: () => void;
  onDecision: (cardId: string, slot: PlayerSlot, status: ApprovalStatus) => void;
  onDone: () => void;
}) {
  const { lang } = useI18n();
  const reviewerName = reviewer === "player1" ? p1Name : p2Name;
  const pendingCards = useMemo(() => {
    if (!reviewer) return [];
    return cards.filter((card) =>
      reviewer === "player1" ? card.player1_status === "pending" : card.player2_status === "pending",
    );
  }, [cards, reviewer]);
  const card = pendingCards[0] ?? null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="max-h-[92vh] overflow-y-auto rounded-t-3xl border-border bg-popover"
      >
        <SheetHeader>
          <SheetTitle className="text-start">
            {lang === "ar" ? "مراجعة الموافقات" : "Private approvals"}
          </SheetTitle>
        </SheetHeader>

        {!reviewer ? (
          <div className="space-y-4 pb-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "اختار مين هيراجع دلوقتي، وبعدها مرّر له الموبايل. الطرف التاني مش هيشوف قراراته."
                : "Choose who is reviewing, then pass them the phone. Decisions are shown one reviewer at a time."}
            </p>
            <div className="grid gap-2">
              <AhButton block onClick={() => onChooseReviewer("player1")}>{p1Name}</AhButton>
              <AhButton variant="outline" block onClick={() => onChooseReviewer("player2")}>{p2Name}</AhButton>
            </div>
          </div>
        ) : !ready ? (
          <div className="flex min-h-[45vh] flex-col items-center justify-center gap-5 pb-6 text-center">
            <ShieldCheck className="size-12 text-primary" strokeWidth={1.75} />
            <div className="space-y-2">
              <p className="text-xl font-black">
                {lang === "ar" ? `الموبايل مع ${reviewerName}` : `Pass the phone to ${reviewerName}`}
              </p>
              <p className="text-sm text-muted-foreground">
                {lang === "ar" ? "القرارات اللي هتتعمل دلوقتي مش هتظهر للطرف التاني هنا." : "Only this reviewer’s choices are shown now."}
              </p>
            </div>
            <AhButton block onClick={onReady}>
              {lang === "ar" ? "أنا جاهز" : "I’m ready"}
            </AhButton>
          </div>
        ) : card ? (
          <div className="space-y-5 pb-6">
            <p className="text-xs font-bold text-muted-foreground">
              {lang === "ar" ? `${pendingCards.length} كارت محتاجين رأيك` : `${pendingCards.length} cards to review`}
            </p>
            <Panel className="space-y-3 text-center">
              <p className="text-lg font-black">{card.title}</p>
              {card.short_description ? (
                <p className="text-sm leading-relaxed text-muted-foreground">{card.short_description}</p>
              ) : null}
              <div className="flex justify-center gap-2">
                <Pill><AppIcon name=<AppIcon name={CATEGORY_EMOJI[card.category]} className="size-5" /> className="me-1 inline size-4" /> {t(`cat_${card.category}`)}</Pill>
                <Pill>{card.intensity}</Pill>
              </div>
            </Panel>
            <div className="grid grid-cols-2 gap-2">
              <AhButton
                block
                onClick={() => onDecision(card.id, reviewer, "approved")}
              >
                <Check className="size-4" /> {lang === "ar" ? "موافق" : "Approve"}
              </AhButton>
              <AhButton
                variant="danger"
                block
                onClick={() => onDecision(card.id, reviewer, "rejected")}
              >
                <X className="size-4" /> {lang === "ar" ? "مش موافق" : "Reject"}
              </AhButton>
            </div>
          </div>
        ) : (
          <div className="flex min-h-[35vh] flex-col items-center justify-center gap-4 pb-6 text-center">
            <ShieldCheck className="size-12 text-success" strokeWidth={1.75} />
            <p className="text-lg font-black">
              {lang === "ar" ? "خلصت مراجعتك" : "Review complete"}
            </p>
            <p className="text-sm text-muted-foreground">
              {lang === "ar" ? "اقفل الشاشة وارجع للطرفين." : "Close this private review and return to the shared screen."}
            </p>
            <AhButton block onClick={onDone}>{lang === "ar" ? "تم" : "Done"}</AhButton>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      {children}
    </div>
  );
}

function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-full border px-3 text-xs font-semibold press active:press-active",
        selected ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface/40",
      )}
    >
      {children}
    </button>
  );
}

function DeckCardItem({
  card,
  p1Name,
  p2Name,
  onEdit,
  onDelete,
  onToggleActive,
}: {
  card: PrivateDeckCard;
  p1Name: string;
  p2Name: string;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
}) {
  const { t, lang } = useI18n();
  const statusKey = cardStatusKey(card);
  const level = LEVELS.find((item) => item.key === card.intensity);

  return (
    <Panel className="animate-rise space-y-3 p-4">
      <div className="flex items-start gap-3">
        <span
          className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-muted text-lg"
          aria-hidden
        >
          {CATEGORY_EMOJI[card.category]}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{card.title}</p>
          {card.short_description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {card.short_description}
            </p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <Pill>{t(`cat_${card.category}`)}</Pill>
            {level ? <Pill><AppIcon name={level.emoji} className="size-4" /> {t(`level_${level.key}`)}</Pill> : null}
            <Pill tone={statusKey === "approved_by_both" ? "success" : "muted"}>
              {t(statusKey)}
            </Pill>
          </div>
        </div>
        <Switch
          checked={card.active}
          onCheckedChange={onToggleActive}
          aria-label={t("card_active")}
        />
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-surface/30 p-3">
        <ApprovalStatusView name={p1Name} status={card.player1_status} />
        <ApprovalStatusView name={p2Name} status={card.player2_status} />
      </div>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        {lang === "ar"
          ? "تغيير الموافقة بيتم من زر «مراجعة خاصة» علشان كل طرف ياخد قراره لوحده."
          : "Approval changes are made through Private review so each partner decides separately."}
      </p>

      <div className="flex gap-2">
        <AhButton variant="outline" size="sm" block onClick={onEdit}>{t("edit_card")}</AhButton>
        <AhButton variant="danger" size="sm" block onClick={onDelete}>{t("delete_card")}</AhButton>
      </div>
    </Panel>
  );
}

function ApprovalStatusView({ name, status }: { name: string; status: ApprovalStatus }) {
  const { lang } = useI18n();
  const Icon = status === "approved" ? Check : status === "rejected" ? X : Clock;
  const label =
    status === "approved"
      ? lang === "ar" ? "موافق" : "Approved"
      : status === "rejected"
        ? lang === "ar" ? "مش موافق" : "Rejected"
        : lang === "ar" ? "لسه" : "Pending";

  return (
    <div className="space-y-1 text-center">
      <p className="truncate text-[11px] font-semibold text-muted-foreground">{name}</p>
      <div
        className={cn(
          "flex min-h-9 items-center justify-center gap-1 rounded-xl border text-[11px] font-bold",
          status === "approved" && "border-success/40 bg-success/10 text-success",
          status === "rejected" && "border-destructive/40 bg-destructive/10 text-destructive",
          status === "pending" && "border-border bg-surface/50 text-muted-foreground",
        )}
      >
        <Icon className="size-3.5" /> {label}
      </div>
    </div>
  );
}
