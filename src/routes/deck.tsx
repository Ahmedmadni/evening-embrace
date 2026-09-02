import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Clock, Plus, X } from "lucide-react";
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
      { title: "بطاقاتنا الخاصة — AFTER HOURS" },
      {
        name: "description",
        content: "بطاقات خاصة بكما لا تدخل اللعبة إلا بموافقة الطرفين.",
      },
      { property: "og:title", content: "بطاقاتنا الخاصة — AFTER HOURS" },
      { property: "og:description", content: "أنشئا بطاقاتكما الخاصة بموافقة متبادلة." },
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
  const { t } = useI18n();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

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

  return (
    <>
      <Screen>
        <div className="space-y-7">
          <div className="space-y-5">
            <ScreenHeader eyebrow="بطاقاتنا" title={t("deck_title")} subtitle={t("deck_sub")} />

            <AhButton block size="md" onClick={() => setDraft({ ...emptyDraft })}>
              <Plus className="size-4" strokeWidth={2.5} aria-hidden />
              {t("add_card")}
            </AhButton>

            {state.deck.length === 0 ? (
              <EmptyState emoji="🔐" title={t("deck_empty")} body={t("deck_empty_sub")} />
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
                    onApprove={(slot, status) => setCardApproval(card.id, slot, status)}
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

      <Sheet open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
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
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  className="min-h-12 rounded-2xl border-border bg-surface/50"
                />
              </Field>
              <Field label={t("card_desc")}>
                <Textarea
                  value={draft.short_description}
                  onChange={(e) => setDraft({ ...draft, short_description: e.target.value })}
                  className="min-h-24 rounded-2xl border-border bg-surface/50"
                />
              </Field>
              <Field label={t("card_category")}>
                <div className="flex flex-wrap gap-2">
                  {PREFERENCE_CATEGORIES.map((c) => (
                    <Chip
                      key={c}
                      selected={draft.category === c}
                      onClick={() => setDraft({ ...draft, category: c })}
                    >
                      {CATEGORY_EMOJI[c]} {t(`cat_${c}`)}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label={t("card_intensity")}>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((l) => (
                    <Chip
                      key={l.key}
                      selected={draft.intensity === l.key}
                      onClick={() => setDraft({ ...draft, intensity: l.key })}
                    >
                      {l.emoji} {t(`level_${l.key}`)}
                    </Chip>
                  ))}
                </div>
              </Field>
              <Field label={t("couple_names")}>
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
                  onCheckedChange={(v) => setDraft({ ...draft, active: v })}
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

      <ConfirmDialog
        open={!!pendingDelete}
        onOpenChange={(o) => !o && setPendingDelete(null)}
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
  onApprove,
}: {
  card: PrivateDeckCard;
  p1Name: string;
  p2Name: string;
  onEdit: () => void;
  onDelete: () => void;
  onToggleActive: () => void;
  onApprove: (slot: PlayerSlot, status: ApprovalStatus) => void;
}) {
  const { t } = useI18n();
  const statusKey = cardStatusKey(card);
  const level = LEVELS.find((l) => l.key === card.intensity);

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
            {level ? (
              <Pill>
                {level.emoji} {t(`level_${level.key}`)}
              </Pill>
            ) : null}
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
        <ApprovalControl
          name={p1Name}
          status={card.player1_status}
          onChange={(s) => onApprove("player1", s)}
        />
        <ApprovalControl
          name={p2Name}
          status={card.player2_status}
          onChange={(s) => onApprove("player2", s)}
        />
      </div>

      <div className="flex gap-2">
        <AhButton variant="outline" size="sm" block onClick={onEdit}>
          {t("edit_card")}
        </AhButton>
        <AhButton variant="danger" size="sm" block onClick={onDelete}>
          {t("delete_card")}
        </AhButton>
      </div>
    </Panel>
  );
}

function ApprovalControl({
  name,
  status,
  onChange,
}: {
  name: string;
  status: ApprovalStatus;
  onChange: (s: ApprovalStatus) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="space-y-2">
      <p className="truncate text-[11px] font-semibold text-muted-foreground">{name}</p>
      <div className="flex gap-1">
        {(
          [
            ["approved", Check],
            ["rejected", X],
            ["pending", Clock],
          ] as [ApprovalStatus, typeof Check][]
        ).map(([s, Icon]) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            aria-label={t(s === "approved" ? "approve" : s === "rejected" ? "reject" : "pending")}
            onClick={() => onChange(s)}
            className={cn(
              "flex min-h-9 flex-1 items-center justify-center rounded-xl border press active:press-active",
              status === s
                ? s === "approved"
                  ? "border-success/60 bg-success/15 text-success"
                  : s === "rejected"
                    ? "border-destructive/60 bg-destructive/15 text-destructive"
                    : "border-primary/60 bg-primary/15 text-primary"
                : "border-border bg-surface/40 text-muted-foreground",
            )}
          >
            <Icon className="size-4" strokeWidth={2.25} aria-hidden />
          </button>
        ))}
      </div>
    </div>
  );
}
