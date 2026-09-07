import { useState } from "react";
import type { ReactNode } from "react";
import { ArrowRightLeft, DoorOpen, EyeOff, Handshake, Play, ScrollText, Sparkles } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R16RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R16";
import { getDareById, dareText } from "@/lib/game/dares";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { THE_DEAL_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  advanceRemoteTheDealV2,
  decideRemoteTheDealV2,
  endRemoteTheDealV2,
  normalizeTheDealItem,
  offerRemoteTheDealV2,
  startRemoteTheDealV2,
  useRemoteTheDealV2,
  type TheDealDecision,
  type TheDealItem,
  type TheDealRuntime,
  type TheDealSlot,
} from "@/lib/remote/remoteTheDealV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteTheDealV2(session.currentGame === THE_DEAL_GAME_ID ? session.sessionId : null, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isSelection = !session.currentGame && lobby.status?.lockedGame === THE_DEAL_GAME_ID;
  const isRuntime = session.currentGame === THE_DEAL_GAME_ID;

  if (!isSelection && !isRuntime) return <R16RuntimePanel session={session} lang={lang} />;

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "الصفقة" : "The Deal"}</SectionTitle>
        <Panel className="space-y-4 border-primary/35 text-center">
          <Handshake className="mx-auto size-10 text-primary" />
          <h2 className="text-lg font-bold">{lang === "ar" ? "خمس بطاقات سرية وخمس جولات تفاوض" : "Five private cards and five negotiation rounds"}</h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar" ? "كل طرف يعرض بطاقة مقلوبة. الظاهر للطرفين هو قيمتها فقط، ولا تُكشف المجموعتان كاملتين إلا في النهاية." : "Each player offers a face-down card. Only its value is shared; both full collections reveal together at the end."}
          </p>
          <ConsentNote lang={lang} />
          <AhButton block size="lg" disabled={busy} onClick={async () => {
            setBusy(true); const result = await startRemoteTheDealV2(session.sessionId, session.revision);
            setLocalError(result.error); setBusy(false);
          }}><Play className="size-4" />{busy ? (lang === "ar" ? "جاري توزيع البطاقات…" : "Dealing cards…") : (lang === "ar" ? "ابدأ الصفقة" : "Start The Deal")}</AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && (!api.runtime || !api.assets)) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة الصفقة…" : "Syncing The Deal…"}</Panel>;
  if (!api.runtime || !api.assets) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة الصفقة…" : "Waiting for The Deal…"}</Panel>;

  const phase = stringValue(api.runtime.state["phase"]);
  const roundIndex = numberValue(api.runtime.state["roundIndex"]);
  const offerValues = objectValue(api.runtime.state["offerValues"]);
  const lastRound = objectValue(api.runtime.state["lastRound"]);
  const outcome = objectValue(api.runtime.state["outcome"]);
  const changeUsed = api.runtime.state["changeUsed"] === true;
  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true); setLocalError(null); const result = await action(); setLocalError(result.error); await api.refresh(); setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "الصفقة" : "The Deal"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">{lang === "ar" ? `جولة ${Math.min(roundIndex + 1, 5)} / 5` : `Round ${Math.min(roundIndex + 1, 5)} / 5`}</span>
      </div>

      {api.runtime.status === "completed" || phase === "complete" ? (
        <CompletedDeal outcome={outcome} lang={lang} />
      ) : phase === "offering" ? (
        <OfferPanel hand={api.assets.myHand} myLocked={api.assets.myOfferLocked} partnerLocked={api.assets.partnerOfferLocked} busy={busy} lang={lang} onOffer={(item) => run(async () => ({ error: (await offerRemoteTheDealV2(api.runtime as TheDealRuntime, item)).error }))} />
      ) : phase === "deciding" ? (
        <DecisionPanel values={offerValues} myLocked={api.assets.myDecisionLocked} partnerLocked={api.assets.partnerDecisionLocked} changeUsed={changeUsed} busy={busy} lang={lang} onDecision={(decision) => run(async () => ({ error: (await decideRemoteTheDealV2(api.runtime as TheDealRuntime, decision)).error }))} />
      ) : phase === "revealed" && lastRound ? (
        <RoundResult value={lastRound} busy={busy} lang={lang} onAdvance={() => run(async () => ({ error: (await advanceRemoteTheDealV2(api.runtime as TheDealRuntime)).error }))} />
      ) : null}

      <ConsentNote lang={lang} />
      <AhButton variant="outline" size="sm" block disabled={busy} onClick={() => run(() => endRemoteTheDealV2(api.runtime?.sessionId ?? session.sessionId, api.runtime?.sessionRevision ?? session.revision))}>
        <DoorOpen className="size-4" />{api.runtime.status === "completed" ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby") : (lang === "ar" ? "إنهاء الصفقة بدون عقوبة" : "End without penalty")}
      </AhButton>
      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function OfferPanel({ hand, myLocked, partnerLocked, busy, lang, onOffer }: { hand: TheDealItem[]; myLocked: boolean; partnerLocked: boolean; busy: boolean; lang: Lang; onOffer: (item: TheDealItem) => void }) {
  if (myLocked) return <Panel className="space-y-4 border-primary/35 text-center"><EyeOff className="mx-auto size-9 text-primary" /><h2 className="text-lg font-bold">{lang === "ar" ? "عرضك اتقفل في السر" : "Your offer is privately locked"}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "شريكك يعرف إنك جاهز فقط. نوع البطاقة ومحتواها لن يظهرا." : "Your partner only knows you're ready. Its type and content stay hidden."}</p><LockStatus mine partner={partnerLocked} lang={lang} /></Panel>;
  return <div className="space-y-4"><Panel><h2 className="text-h3">{lang === "ar" ? "مجموعتك الخاصة" : "Your private collection"}</h2><p className="mt-1 text-xs text-muted-foreground">{lang === "ar" ? "اختار بطاقة تعرضها مقلوبة. سيظهر رقم القيمة فقط." : "Choose one face-down offer. Only the value number will be shown."}</p></Panel><div className="grid gap-3">{hand.map((item) => <DealItemCard key={`${item.kind}:${item.id}`} item={item} lang={lang} valueVisible onClick={() => onOffer(item)} disabled={busy} />)}</div></div>;
}

function DecisionPanel({ values, myLocked, partnerLocked, changeUsed, busy, lang, onDecision }: { values: JsonObject | null; myLocked: boolean; partnerLocked: boolean; changeUsed: boolean; busy: boolean; lang: Lang; onDecision: (value: TheDealDecision) => void }) {
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><ArrowRightLeft className="mx-auto size-8 text-primary" /><h2 className="text-h2">{lang === "ar" ? "القيم فقط — البطاقات ما زالت سرية" : "Values only — cards remain private"}</h2><div className="grid grid-cols-2 gap-2"><ValueCard slot="player1" value={numberValue(values?.["player1"])} lang={lang} /><ValueCard slot="player2" value={numberValue(values?.["player2"])} lang={lang} /></div></Panel>{myLocked ? <Panel className="space-y-3 text-center"><EyeOff className="mx-auto size-8 text-primary" /><p className="font-bold">{lang === "ar" ? "قرارك اتقفل في السر" : "Your decision is privately locked"}</p><LockStatus mine partner={partnerLocked} lang={lang} /></Panel> : <Panel className="space-y-3"><p className="text-center text-xs text-muted-foreground">{lang === "ar" ? "التبديل يتم فقط إذا اختار الطرفان قبول. لا يتم استنتاج سبب التغيير أو التمرير." : "The swap happens only if both choose Accept. No reason is inferred from Change or Soft Pass."}</p><div className="grid grid-cols-3 gap-2"><AhButton size="sm" disabled={busy} onClick={() => onDecision("accept")}>{lang === "ar" ? "قبول" : "Accept"}</AhButton><AhButton size="sm" variant="outline" disabled={busy || changeUsed} onClick={() => onDecision("change")}>{lang === "ar" ? "تغيير" : "Change"}</AhButton><AhButton size="sm" variant="ghost" disabled={busy} onClick={() => onDecision("soft_pass")}>{lang === "ar" ? "تمرير هادئ" : "Soft Pass"}</AhButton></div>{changeUsed ? <p className="text-center text-[11px] text-muted-foreground">{lang === "ar" ? "تم استخدام التغيير مرة في هذه الجولة." : "Change was already used this round."}</p> : null}</Panel>}</div>;
}

function RoundResult({ value, busy, lang, onAdvance }: { value: JsonObject; busy: boolean; lang: Lang; onAdvance: () => void }) {
  const swapped = value["swapped"] === true; const values = objectValue(value["offerValues"]);
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><Sparkles className="mx-auto size-9 text-primary" /><h2 className="text-h2">{swapped ? (lang === "ar" ? "تمت الصفقة" : "Deal accepted") : (lang === "ar" ? "لا تبديل — بدون عقوبة" : "No swap — no penalty")}</h2><div className="grid grid-cols-2 gap-2"><ValueCard slot="player1" value={numberValue(values?.["player1"])} lang={lang} /><ValueCard slot="player2" value={numberValue(values?.["player2"])} lang={lang} /></div><p className="text-[11px] text-muted-foreground">{lang === "ar" ? "تظل هوية البطاقتين مخفية حتى نهاية الجولة الخامسة." : "Both card identities remain hidden until the fifth round ends."}</p></Panel><AhButton block disabled={busy} onClick={onAdvance}>{lang === "ar" ? "الجولة التالية" : "Next round"}</AhButton></div>;
}

function CompletedDeal({ outcome, lang }: { outcome: JsonObject | null; lang: Lang }) {
  const hand1 = itemArray(outcome?.["player1Hand"]); const hand2 = itemArray(outcome?.["player2Hand"]); const score1 = objectValue(outcome?.["player1Score"]); const score2 = objectValue(outcome?.["player2Score"]); const winner = stringValue(outcome?.["winnerSlot"]);
  return <div className="space-y-4"><Panel className="space-y-3 border-primary/40 text-center"><Sparkles className="mx-auto size-10 text-primary" /><h2 className="text-h2">{lang === "ar" ? "الكشف المتزامن للمجموعتين" : "Both collections revealed together"}</h2><p className="text-sm font-bold text-primary">{winner ? (lang === "ar" ? `${slotName(winner as TheDealSlot, lang)} كسب` : `${slotName(winner as TheDealSlot, lang)} wins`) : (lang === "ar" ? "تعادل" : "Tie")}</p><p className="text-xs text-muted-foreground">{lang === "ar" ? "تنوع 3 أنواع أو أكثر يضيف 15 نقطة." : "Three or more item types add a 15-point diversity bonus."}</p></Panel><Collection title={slotName("player1", lang)} hand={hand1} score={score1} lang={lang} /><Collection title={slotName("player2", lang)} hand={hand2} score={score2} lang={lang} /></div>;
}

function Collection({ title, hand, score, lang }: { title: string; hand: TheDealItem[]; score: JsonObject | null; lang: Lang }) {
  return <div className="space-y-3"><Panel className="flex items-center justify-between"><h3 className="font-bold">{title}</h3><span className="text-xl font-black text-primary">{numberValue(score?.["total"])}</span></Panel>{hand.map((item, index) => <DealItemCard key={`${item.kind}:${item.id}:${index}`} item={item} lang={lang} valueVisible />)}{numberValue(score?.["diversityBonus"]) > 0 ? <p className="text-center text-xs font-semibold text-success">+15 {lang === "ar" ? "تنوع" : "diversity"}</p> : null}</div>;
}

function DealItemCard({ item, lang, valueVisible, onClick, disabled }: { item: TheDealItem; lang: Lang; valueVisible?: boolean; onClick?: () => void; disabled?: boolean }) {
  let body: ReactNode;
  if (item.kind === "position") body = <img src={getPositionImageUrl(Number(item.id))} alt={`#${item.id}`} className="mx-auto max-h-[34vh] w-full rounded-xl object-contain" loading="lazy" />;
  else if (item.kind === "dare") { const dare = getDareById(item.id); body = <p className="text-sm leading-relaxed">{dare ? dareText(dare, lang) : item.id}</p>; }
  else body = <p className="text-sm leading-relaxed">{item.text ?? (lang === "ar" ? "حكم خاص" : "Private command")}</p>;
  const content = <><div className="mb-2 flex items-center justify-between gap-2"><span className="flex items-center gap-1 text-[10px] font-bold text-primary"><ScrollText className="size-3" />{item.kind}</span>{valueVisible ? <span className="rounded-full bg-primary/10 px-2 py-1 text-xs font-black text-primary">{item.value}</span> : null}</div>{body}</>;
  return onClick ? <button type="button" disabled={disabled} onClick={onClick} className="w-full rounded-2xl border border-border bg-card p-4 text-start shadow-sm transition hover:border-primary/50 disabled:opacity-50">{content}</button> : <Panel className="p-4 text-start">{content}</Panel>;
}

function ConsentNote({ lang }: { lang: Lang }) { return <div className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">{lang === "ar" ? "النتيجة اقتراح فقط وليست موافقة على التنفيذ. القبول والتغيير والتمرير الهادئ متاحة، ويمكن الإنهاء بدون عقوبة." : "The result is only a suggestion, never execution consent. Accept / Change / Soft Pass remain available, and either player may end without penalty."}</div>; }
function LockStatus({ mine, partner, lang }: { mine: boolean; partner: boolean; lang: Lang }) { return <div className="grid grid-cols-2 gap-2 text-xs"><Status ok={mine} text={lang === "ar" ? "اختياري جاهز" : "My choice ready"} /><Status ok={partner} text={lang === "ar" ? "اختيار الشريك" : "Partner choice"} /></div>; }
function Status({ ok, text }: { ok: boolean; text: string }) { return <div className={(ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground") + " rounded-xl border px-3 py-2 font-semibold"}>{ok ? "✓ " : "• "}{text}</div>; }
function ValueCard({ slot, value, lang }: { slot: TheDealSlot; value: number; lang: Lang }) { return <div className="rounded-xl border border-border bg-muted p-3"><p className="text-[10px] text-muted-foreground">{slotName(slot, lang)}</p><p className="text-3xl font-black text-primary">{value}</p></div>; }
function slotName(slot: TheDealSlot, lang: Lang) { return slot === "player1" ? (lang === "ar" ? "الطرف الأول" : "Player 1") : (lang === "ar" ? "الطرف الثاني" : "Player 2"); }
function ErrorText({ text }: { text: string }) { return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function itemArray(value: unknown): TheDealItem[] { return Array.isArray(value) ? value.map(normalizeTheDealItem).filter((item): item is TheDealItem => item !== null) : []; }
