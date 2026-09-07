import { Crown, Heart, Pencil, Plus, Repeat2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import type { CommandIntensity, CommandSourceFilter } from "@/lib/game/commandDeck";
import { getRemotePreferencesStatus, type RemotePreferencesStatus } from "@/lib/remote/remotePreferences";
import { useRemoteSession } from "@/lib/remote/remoteSession";
import {
  dealRemotePartnerCardCandidates,
  deleteRemotePartnerCard,
  finishRemotePartnerCard,
  listRemotePartnerCards,
  parseRemotePartnerCardState,
  saveRemotePartnerCard,
  selectRemotePartnerCard,
  startRemotePartnerCardExecution,
  startRemotePartnerCardNight,
  type RemotePartnerCard,
  type RemotePartnerCardLayout,
  type RemotePartnerCardOutcome,
} from "@/lib/remote/games/remotePartnerCards";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type View = "menu" | "manage" | "play";

type Draft = {
  id?: string;
  text: string;
  intensity: CommandIntensity;
  active: boolean;
  includeInRandom: boolean;
};

const emptyDraft: Draft = {
  text: "",
  intensity: "bold",
  active: true,
  includeInRandom: true,
};

const COUNTS = [3, 5, 7, 10] as const;
const LAYOUTS: { value: RemotePartnerCardLayout; ar: string; en: string }[] = [
  { value: "fan", ar: "مروحة", en: "Fan" },
  { value: "grid", ar: "شبكة", en: "Grid" },
  { value: "row", ar: "صف", en: "Row" },
  { value: "stack", ar: "رصة", en: "Stack" },
];
const SOURCES: { value: CommandSourceFilter; ar: string; en: string }[] = [
  { value: "all", ar: "من الكل", en: "All" },
  { value: "mine", ar: "من أحكامي", en: "Mine" },
  { value: "partner", ar: "من الطرف التاني", en: "Partner" },
];

export function RemotePartnerCardsPanel({
  onBack,
  onOpenPreferences,
}: {
  onBack: () => void;
  onOpenPreferences: () => void;
}) {
  const { lang, t } = useI18n();
  const { user, remoteAvailable } = useAuth();
  const { couple } = useCouple();
  const { session, mySlot, refresh } = useRemoteSession();
  const [view, setView] = useState<View>("menu");
  const [cards, setCards] = useState<RemotePartnerCard[]>([]);
  const [preferences, setPreferences] = useState<RemotePreferencesStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [layout, setLayout] = useState<RemotePartnerCardLayout>("fan");
  const [source, setSource] = useState<CommandSourceFilter>("all");
  const [favorite, setFavorite] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [restartSetup, setRestartSetup] = useState(false);
  const dealing = useRef(false);

  const state = useMemo(() => parseRemotePartnerCardState(session), [session]);
  const byId = useMemo(() => new Map(cards.map((card) => [card.id, card])), [cards]);
  const ownCards = useMemo(() => cards.filter((card) => card.owner_user_id === user?.id), [cards, user?.id]);
  const partnerCount = cards.filter((card) => card.owner_user_id !== user?.id && card.active).length;
  const currentCard = state ? byId.get(state.selectedIds[state.executionIndex] ?? "") ?? null : null;
  const isMyTurn = Boolean(state && mySlot && state.turn === mySlot);

  const loadAll = useCallback(async () => {
    if (!remoteAvailable || !user || !couple?.partnerId || !session) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [cardResult, prefResult] = await Promise.all([
      listRemotePartnerCards(),
      getRemotePreferencesStatus(),
    ]);
    setCards(cardResult.cards);
    setPreferences(prefResult.status);
    setError(cardResult.error ?? prefResult.error);
    setLoading(false);
  }, [remoteAvailable, user, couple?.partnerId, session?.id]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    setFavorite(false);
    setRepeat(false);
  }, [state?.executionIndex, state?.nightId]);

  useEffect(() => {
    if (
      view !== "play" || !session || !state || state.status !== "choosing" ||
      state.candidateIds.length > 0 || !isMyTurn || dealing.current
    ) return;
    dealing.current = true;
    void (async () => {
      const result = await dealRemotePartnerCardCandidates(session, state, state.source);
      if (result.error) setError(result.error);
      await refresh();
      dealing.current = false;
    })();
  }, [view, session, state, isMyTurn, refresh]);

  const run = async (action: () => Promise<{ error: string | null }>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action();
    if (result.error) setError(result.error);
    await refresh();
    setBusy(false);
  };

  if (!remoteAvailable || !user || !couple?.partnerId) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={back(lang)} onExit={onBack} />
        <div className="pt-12">
          <EmptyState emoji="LockKeyhole" title={lang === "ar" ? "اربطوا حسابين الأول" : "Link both accounts first"} />
        </div>
      </Screen>
    );
  }

  if (!session || loading) {
    return <Screen className="flex items-center justify-center"><p className="text-sm text-muted-foreground">{t("loading")}</p></Screen>;
  }

  if (view === "manage") {
    return (
      <Screen>
        <GameHeader title={lang === "ar" ? "أحكامي" : "My cards"} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="space-y-5 pt-4">
          <ScreenHeader
            title={lang === "ar" ? "كل واحد يدير أحكامه بنفسه" : "Each partner manages their own cards"}
            subtitle={lang === "ar" ? `عندك ${ownCards.length} حكم، والطرف التاني عنده ${partnerCount} مفعّل.` : `You have ${ownCards.length} cards; your partner has ${partnerCount} active.`}
          />

          {draft ? (
            <Panel className="space-y-4">
              <Textarea
                value={draft.text}
                maxLength={240}
                rows={4}
                onChange={(event) => setDraft({ ...draft, text: event.target.value })}
                placeholder={lang === "ar" ? "اكتب الحكم بطريقتك…" : "Write your card…"}
                className="rounded-2xl bg-surface"
              />
              <div className="grid grid-cols-3 gap-2">
                {(["romantic", "bold", "very_bold"] as CommandIntensity[]).map((value) => (
                  <button key={value} type="button" onClick={() => setDraft({ ...draft, intensity: value })}
                    className={cn("min-h-11 rounded-xl border px-2 text-xs font-bold", draft.intensity === value ? "border-plum bg-plum text-primary-foreground" : "border-border bg-surface")}>
                    {intensityLabel(value, lang)}
                  </button>
                ))}
              </div>
              <ToggleRow label={lang === "ar" ? "مفعّل" : "Active"} checked={draft.active} onChange={(active) => setDraft({ ...draft, active })} />
              <ToggleRow label={lang === "ar" ? "يدخل في السحب العشوائي" : "Include in random draws"} checked={draft.includeInRandom} onChange={(includeInRandom) => setDraft({ ...draft, includeInRandom })} />
              <div className="grid grid-cols-2 gap-2">
                <AhButton variant="outline" block onClick={() => setDraft(null)}>{lang === "ar" ? "إلغاء" : "Cancel"}</AhButton>
                <AhButton block disabled={busy || !draft.text.trim()} onClick={async () => {
                  setBusy(true);
                  const result = await saveRemotePartnerCard(draft);
                  setBusy(false);
                  if (result.error) { setError(result.error); return; }
                  setDraft(null);
                  await loadAll();
                }}>{lang === "ar" ? "حفظ" : "Save"}</AhButton>
              </div>
            </Panel>
          ) : (
            <AhButton block onClick={() => setDraft({ ...emptyDraft })}><Plus className="size-4" />{lang === "ar" ? "أضف حكم" : "Add card"}</AhButton>
          )}

          <div className="space-y-2">
            {ownCards.length === 0 ? (
              <Panel className="text-center text-sm text-muted-foreground">{lang === "ar" ? "لسه ما ضفتش أحكام." : "You have not added cards yet."}</Panel>
            ) : ownCards.map((card) => (
              <Panel key={card.id} className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold leading-6">{card.text}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{intensityLabel(card.intensity, lang)} · {card.active ? (lang === "ar" ? "مفعّل" : "Active") : (lang === "ar" ? "مقفول" : "Off")}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button type="button" className="grid size-10 place-items-center rounded-xl border border-border" onClick={() => setDraft({ id: card.id, text: card.text, intensity: card.intensity, active: card.active, includeInRandom: card.include_in_random })}><Pencil className="size-4" /></button>
                    <button type="button" className="grid size-10 place-items-center rounded-xl border border-border text-destructive" onClick={async () => {
                      if (busy) return;
                      setBusy(true);
                      const result = await deleteRemotePartnerCard(card.id);
                      setBusy(false);
                      if (result.error) { setError(result.error); return; }
                      await loadAll();
                    }}><Trash2 className="size-4" /></button>
                  </div>
                </div>
              </Panel>
            ))}
          </div>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (view === "menu") {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={back(lang)} onExit={onBack} />
        <div className="space-y-5 py-8 text-center">
          <Crown className="mx-auto size-10 text-plum" />
          <ScreenHeader
            title={lang === "ar" ? "أحكامكم أنتم" : "Your own partner cards"}
            subtitle={lang === "ar" ? "مفيش أحكام جاهزة من التطبيق. كل طرف يكتب أحكامه بنفسه، والاختيار وقت اللعب بيبقى بالتبادل." : "The app does not seed commands. Each partner writes their own cards and you pick alternately."}
          />
          <div className="grid gap-3">
            <AhButton block size="lg" onClick={() => setView("play")}>{lang === "ar" ? "ابدأ ليلة الأحكام" : "Start card night"}</AhButton>
            <AhButton variant="outline" block onClick={() => setView("manage")}>{lang === "ar" ? "إدارة أحكامي" : "Manage my cards"}</AhButton>
          </div>
        </div>
      </Screen>
    );
  }

  if (!preferences?.bothSubmitted) {
    return <Locked lang={lang} onBack={() => setView("menu")} onOpenPreferences={onOpenPreferences} titleAr="اختيارات السهرة الأول" bodyAr="كل طرف يحفظ اختياراته بشكل خاص قبل ليلة الأحكام." />;
  }
  if (!preferences.mutualIds.includes("winner_command")) {
    return <Locked lang={lang} onBack={() => setView("menu")} onOpenPreferences={onOpenPreferences} titleAr="الأحكام مش ضمن المشترك الليلة" bodyAr="مش هنبدأ ليلة الأحكام إلا لو النوع ده متفق عليه بينكم." />;
  }

  const usableCards = cards.filter((card) => card.active && card.include_in_random);
  if (usableCards.length === 0) {
    return (
      <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="pt-10"><EmptyState emoji="Crown" title={lang === "ar" ? "مفيش أحكام مفعّلة للسحب" : "No cards enabled for draws"} action={<AhButton onClick={() => setView("manage")}>{lang === "ar" ? "إدارة أحكامي" : "Manage cards"}</AhButton>} /></div>
      </Screen>
    );
  }

  const otherGameActive = session.current_game !== null && session.current_game !== "partner_cards" && !["completed", "passed", "cancelled"].includes(session.phase ?? "");
  if (!state && otherGameActive) {
    return <Locked lang={lang} onBack={() => setView("menu")} titleAr="في لعبة شغالة دلوقتي" bodyAr="كمّلوا الجولة الحالية الأول وبعدها افتحوا ليلة الأحكام." />;
  }

  const showSetup = !state || (state.status === "completed" && restartSetup);
  if (showSetup) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="space-y-5 py-7 text-center">
          <ScreenHeader title={lang === "ar" ? "هنختار كام حكم؟" : "How many cards?"} subtitle={lang === "ar" ? "كل مجموعة تظهر قدامكم تتشال من باقي السهرة حتى لو ما اخترتوش منها." : "Every offered group is excluded for the rest of the night, even if not selected."} />
          <Picker label={lang === "ar" ? "شكل الكروت" : "Card layout"}>
            {LAYOUTS.map((item) => <Choice key={item.value} active={layout === item.value} onClick={() => setLayout(item.value)}>{lang === "ar" ? item.ar : item.en}</Choice>)}
          </Picker>
          <Picker label={lang === "ar" ? "مصدر أول سحبة" : "First draw source"}>
            {SOURCES.map((item) => <Choice key={item.value} active={source === item.value} onClick={() => setSource(item.value)}>{lang === "ar" ? item.ar : item.en}</Choice>)}
          </Picker>
          <div className="grid grid-cols-2 gap-3">
            {COUNTS.map((count) => <AhButton key={count} variant="outline" size="lg" disabled={busy} onClick={() => run(async () => {
              const result = await startRemotePartnerCardNight(session, count, layout, source);
              setRestartSetup(false);
              return { error: result.error };
            })}>{lang === "ar" ? `${count} أحكام` : `${count} cards`}</AhButton>)}
          </div>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "choosing") {
    const candidates = state.candidateIds.map((id) => byId.get(id)).filter((card): card is RemotePartnerCard => !!card);
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="space-y-4 pt-4">
          <ScreenHeader title={isMyTurn ? (lang === "ar" ? "دورك تختار" : "Your pick") : (lang === "ar" ? "دور الطرف التاني" : "Partner's pick")} subtitle={lang === "ar" ? `اخترتوا ${state.selectedIds.length} من ${state.targetCount}` : `${state.selectedIds.length} of ${state.targetCount}`} />
          {isMyTurn ? (
            <div className="grid grid-cols-3 gap-2">
              {SOURCES.map((item) => <Choice key={item.value} active={state.source === item.value} onClick={() => {
                if (busy) return;
                void run(async () => {
                  const result = await dealRemotePartnerCardCandidates(session, state, item.value);
                  return { error: result.error };
                });
              }}>{lang === "ar" ? item.ar : item.en}</Choice>)}
            </div>
          ) : null}
          {candidates.length > 0 ? <FaceDownHand cards={candidates} layout={state.layout} disabled={busy || !isMyTurn} onPick={(id) => void run(async () => {
            const result = await selectRemotePartnerCard(session, state, id);
            return { error: result.error };
          })} /> : <Panel className="text-center text-sm text-muted-foreground">{isMyTurn ? (lang === "ar" ? "بجهزلك سحبة جديدة…" : "Preparing a new draw…") : (lang === "ar" ? "مستنيين الطرف التاني…" : "Waiting for your partner…")}</Panel>}
          <BackTray count={state.selectedIds.length} target={state.targetCount} />
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "ready") {
    return (
      <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="space-y-5 py-8 text-center"><ScreenHeader title={lang === "ar" ? "أحكام الليلة جاهزة" : "Cards ready"} subtitle={lang === "ar" ? "دلوقتي نكشفهم واحد واحد." : "Reveal them one by one."} /><BackTray count={state.selectedIds.length} target={state.targetCount} /><AhButton block size="lg" disabled={busy} onClick={() => run(async () => { const result = await startRemotePartnerCardExecution(session, state); return { error: result.error }; })}>{lang === "ar" ? "يلا نبدأ" : "Start"}</AhButton></div>
      </Screen>
    );
  }

  if (state.status === "executing") {
    if (!currentCard) {
      return <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} /><div className="pt-12 text-center"><AhButton variant="outline" onClick={() => void loadAll()}>{lang === "ar" ? "حدّث الكروت" : "Refresh cards"}</AhButton></div></Screen>;
    }
    return (
      <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
        <div className="space-y-4 pt-4">
          <Panel className="text-center"><p className="text-xs text-muted-foreground">{lang === "ar" ? `الحكم ${state.executionIndex + 1} من ${state.selectedIds.length}` : `Card ${state.executionIndex + 1} of ${state.selectedIds.length}`}</p><p className="mt-4 text-xl font-black leading-8">{currentCard.text}</p></Panel>
          <Panel className="space-y-3">
            <div className="grid grid-cols-2 gap-2"><ToggleButton active={favorite} onClick={() => setFavorite(!favorite)}><Heart className="size-4" />{lang === "ar" ? "من المفضلة" : "Favorite"}</ToggleButton><ToggleButton active={repeat} onClick={() => setRepeat(!repeat)}><Repeat2 className="size-4" />{lang === "ar" ? "نكررها" : "Repeat"}</ToggleButton></div>
            <AhButton block size="lg" disabled={busy} onClick={() => finish("done")}>{lang === "ar" ? "تم الحكم" : "Done"}</AhButton>
            <AhButton variant="ghost" block disabled={busy} onClick={() => finish("skip")}>{lang === "ar" ? "عدّيه" : "Skip"}</AhButton>
          </Panel>
        </div>
      </Screen>
    );
  }

  return (
    <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={() => setView("menu")} />
      <div className="space-y-5 py-10 text-center"><Crown className="mx-auto size-10 text-plum" /><ScreenHeader title={lang === "ar" ? "خلصت ليلة الأحكام" : "Card night complete"} subtitle={lang === "ar" ? `${state.executions.filter((item) => item.outcome === "done").length} تم · ${state.executions.filter((item) => item.outcome === "skip").length} اتعدّى` : `${state.executions.filter((item) => item.outcome === "done").length} done · ${state.executions.filter((item) => item.outcome === "skip").length} skipped`} /><AhButton block onClick={() => setRestartSetup(true)}>{lang === "ar" ? "ليلة جديدة" : "New night"}</AhButton><AhButton variant="outline" block onClick={() => setView("menu")}>{lang === "ar" ? "رجوع" : "Back"}</AhButton></div>
    </Screen>
  );

  async function finish(outcome: RemotePartnerCardOutcome) {
    await run(async () => {
      const result = await finishRemotePartnerCard(session, state!, outcome, favorite, repeat);
      return { error: result.error };
    });
  }
}

function Locked({ lang, onBack, onOpenPreferences, titleAr, bodyAr }: { lang: "ar" | "en"; onBack: () => void; onOpenPreferences?: () => void; titleAr: string; bodyAr: string }) {
  return <Screen><GameHeader title={title(lang)} exitLabel={back(lang)} onExit={onBack} /><div className="pt-10"><EmptyState emoji="HeartHandshake" title={lang === "ar" ? titleAr : "This option is not available yet"} body={lang === "ar" ? bodyAr : "Finish the current setup or game first."} action={onOpenPreferences ? <AhButton variant="outline" onClick={onOpenPreferences}>{lang === "ar" ? "راجع اختياراتنا" : "Review preferences"}</AhButton> : undefined} /></div></Screen>;
}

function FaceDownHand({ cards, layout, disabled, onPick }: { cards: RemotePartnerCard[]; layout: RemotePartnerCardLayout; disabled: boolean; onPick: (id: string) => void }) {
  if (layout === "grid") return <div className="grid grid-cols-3 gap-3">{cards.map((card, index) => <CardBack key={card.id} index={index} disabled={disabled} onClick={() => onPick(card.id)} />)}</div>;
  if (layout === "row") return <div className="flex gap-3 overflow-x-auto pb-3">{cards.map((card, index) => <CardBack key={card.id} index={index} disabled={disabled} onClick={() => onPick(card.id)} className="w-36 shrink-0" />)}</div>;
  const mid = (cards.length - 1) / 2;
  return <div className={cn("relative mx-auto w-full max-w-md", layout === "stack" ? "h-[290px]" : "h-[300px]")}>{cards.map((card, index) => { const offset = index - mid; return <CardBack key={card.id} index={index} disabled={disabled} onClick={() => onPick(card.id)} className="absolute left-1/2 top-4 w-[42%]" style={{ transform: layout === "stack" ? `translateX(calc(-50% + ${offset * 28}px)) translateY(${Math.abs(offset) * 7}px) rotate(${offset * 3}deg)` : `translateX(calc(-50% + ${offset * 45}px)) translateY(${Math.abs(offset) * 10}px) rotate(${offset * 7}deg)`, zIndex: 10 - Math.abs(offset) }} />; })}</div>;
}

function CardBack({ index, disabled, onClick, className, style }: { index: number; disabled: boolean; onClick: () => void; className?: string; style?: React.CSSProperties }) {
  return <button type="button" disabled={disabled} onClick={onClick} style={style} aria-label={`card ${index + 1}`} className={cn("relative aspect-[3/4] overflow-hidden rounded-2xl border-[3px] border-plum bg-plum shadow-elegant press disabled:opacity-60", className)}><span className="absolute inset-2 rounded-xl border border-coral/45" /><Crown className="absolute left-1/2 top-1/2 size-9 -translate-x-1/2 -translate-y-1/2 text-coral" /></button>;
}

function BackTray({ count, target }: { count: number; target: number }) {
  return <Panel className="flex items-center justify-between"><span className="text-sm font-bold">{count} / {target}</span><div className="flex -space-x-2 rtl:space-x-reverse">{Array.from({ length: Math.min(count, 7) }, (_, index) => <span key={index} className="h-10 w-7 rounded-lg border-2 border-cream bg-plum shadow-sm" />)}</div></Panel>;
}

function Picker({ label, children }: { label: string; children: React.ReactNode }) { return <div className="space-y-2 text-start"><p className="text-xs font-bold text-muted-foreground">{label}</p><div className="grid grid-cols-3 gap-2">{children}</div></div>; }
function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) { return <button type="button" onClick={onClick} className={cn("min-h-11 rounded-xl border px-2 text-xs font-bold", active ? "border-plum bg-plum text-primary-foreground" : "border-border bg-surface")}>{children}</button>; }
function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) { return <div className="flex items-center justify-between rounded-2xl border border-border bg-surface p-3"><span className="text-sm font-bold">{label}</span><Switch checked={checked} onCheckedChange={onChange} /></div>; }
function ToggleButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) { return <button type="button" onClick={onClick} className={cn("flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-bold", active ? "border-coral bg-coral/10 text-coral-strong" : "border-border bg-surface")}>{children}</button>; }
function ErrorText({ text }: { text: string }) { return <p className="text-sm font-semibold text-destructive">{text}</p>; }
function intensityLabel(value: CommandIntensity, lang: "ar" | "en") { if (lang === "en") return value === "romantic" ? "Light" : value === "bold" ? "Bold" : "Very bold"; return value === "romantic" ? "خفيف" : value === "bold" ? "جريء" : "جريء جدًا"; }
function title(lang: "ar" | "en") { return lang === "ar" ? "ليلة الأحكام" : "Partner Cards"; }
function back(lang: "ar" | "en") { return lang === "ar" ? "رجوع" : "Back"; }
