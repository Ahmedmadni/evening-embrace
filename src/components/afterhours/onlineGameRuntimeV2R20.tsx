import { useEffect, useState } from "react";
import { DoorOpen, Flame, HeartPulse, Play, RefreshCw, Shield, Sparkles, Swords, Trophy } from "lucide-react";
import { AhButton, Panel, Pill, SectionTitle } from "@/components/afterhours/base";
import { Dice3D } from "@/components/afterhours/dice3d";
import { OnlineGameRuntimeV2Panel as R19RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R19";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { DOUBLE_OR_NOTHING_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  chooseRemoteDoubleRerollV2,
  chooseRemoteDoubleStanceV2,
  endRemoteDoubleOrNothingV2,
  nextRemoteDoubleMatchV2,
  startRemoteDoubleOrNothingV2,
  submitRemoteDoubleModifierV2,
  useRemoteDoubleOrNothingV2,
  type DoubleModifier,
  type DoubleOrNothingRuntime,
} from "@/lib/remote/remoteDoubleOrNothingV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteDoubleOrNothingV2(
    session.currentGame === DOUBLE_OR_NOTHING_GAME_ID ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isSelection = !session.currentGame && lobby.status?.lockedGame === DOUBLE_OR_NOTHING_GAME_ID;
  const isRuntime = session.currentGame === DOUBLE_OR_NOTHING_GAME_ID;

  if (!isSelection && !isRuntime) return <R19RuntimePanel session={session} lang={lang} />;

  if (isSelection) {
    return <section className="mt-5"><SectionTitle>Double or Nothing</SectionTitle><Panel className="space-y-4 border-primary/35 text-center"><Swords className="mx-auto size-10 text-primary"/><h2 className="text-lg font-bold">{lang === "ar" ? "خمس مواجهات… ضاعف أو العب بأمان" : "Five matches: double down or play it safe"}</h2><p className="text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "لكل لاعب 12 نقطة صحة ورمزا نار. اختاروا الهجوم أو الدفاع في السر، ثم المخاطرة أو الأمان، واحتفظوا بالرمية أو اصرفوا رمزًا لإعادتها." : "Each player starts with 12 health and two Fire Tokens. Privately choose Attack or Defend, choose Risk or Safe, then keep the roll or spend a token to reroll."}</p><ConsentNote lang={lang}/><AhButton block size="lg" disabled={busy} onClick={async () => { setBusy(true); const result = await startRemoteDoubleOrNothingV2(session.sessionId, session.revision); setLocalError(result.error); setBusy(false); }}><Play className="size-4"/>{busy ? (lang === "ar" ? "جاري تجهيز المواجهة…" : "Preparing matches…") : (lang === "ar" ? "ابدأوا اللعبة" : "Start game")}</AhButton>{localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""}/> : null}</Panel></section>;
  }

  if (api.loading && !api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة اللعبة…" : "Syncing game…"}</Panel>;
  if (!api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة…" : "Waiting for game state…"}</Panel>;

  const runtime = api.runtime;
  const state = runtime.state;
  const phase = stringValue(state["phase"]);
  const matchNumber = numberValue(state["matchNumber"]) || 1;
  const tokens = objectValue(state["tokens"]);
  const points = objectValue(state["points"]);
  const rolls = objectValue(state["roll"]);
  const myHealth = numberValue(state[runtime.mySlot === "player1" ? "healthP1" : "healthP2"]);
  const partnerHealth = numberValue(state[runtime.mySlot === "player1" ? "healthP2" : "healthP1"]);
  const otherSlot = runtime.mySlot === "player1" ? "player2" : "player1";
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true); setLocalError(null);
    const result = await action(); setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  return <section className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><SectionTitle>Double or Nothing</SectionTitle><Pill tone="gold">{lang === "ar" ? `المواجهة ${Math.min(matchNumber, 5)}/5` : `Match ${Math.min(matchNumber, 5)}/5`}</Pill></div><div className="grid grid-cols-2 gap-2"><PlayerCard name={lang === "ar" ? "أنت" : "You"} health={myHealth} tokens={numberValue(tokens?.[runtime.mySlot])} points={numberValue(points?.[runtime.mySlot])} active={myTurn}/><PlayerCard name={session.partnerDisplayName ?? (lang === "ar" ? "الشريك" : "Partner")} health={partnerHealth} tokens={numberValue(tokens?.[otherSlot])} points={numberValue(points?.[otherSlot])} active={runtime.currentTurn === otherSlot}/></div>{runtime.status === "completed" || phase === "complete" ? <Completed runtime={runtime} partnerName={session.partnerDisplayName} lang={lang}/> : <><PhasePanel runtime={runtime} phase={phase} modifierStatus={api.modifierStatus} busy={busy} lang={lang} onModifier={(value) => void run(() => submitRemoteDoubleModifierV2(runtime, value))} onStance={(value) => void run(() => chooseRemoteDoubleStanceV2(runtime, value))} onReroll={(value) => void run(() => chooseRemoteDoubleRerollV2(runtime, value))} onNext={() => void run(() => nextRemoteDoubleMatchV2(runtime))}/></>}<ConsentNote lang={lang}/><AhButton block size="sm" variant="outline" disabled={busy} onClick={() => void run(() => endRemoteDoubleOrNothingV2(runtime.sessionId, runtime.sessionRevision))}><DoorOpen className="size-4"/>{lang === "ar" ? "إنهاء بدون عقوبة" : "End without penalty"}</AhButton>{localError || api.error ? <ErrorText text={localError ?? api.error ?? ""}/> : null}</section>;
}

function PhasePanel({ runtime, phase, modifierStatus, busy, lang, onModifier, onStance, onReroll, onNext }: {
  runtime: DoubleOrNothingRuntime;
  phase: string | null;
  modifierStatus: { myLocked: boolean; partnerLocked: boolean } | null;
  busy: boolean;
  lang: Lang;
  onModifier: (value: DoubleModifier) => void;
  onStance: (value: "risk" | "safe") => void;
  onReroll: (value: boolean) => void;
  onNext: () => void;
}) {
  const state = runtime.state;
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const rolls = objectValue(state["roll"]);
  const myRoll = numberValue(rolls?.[runtime.mySlot]);
  const otherSlot = runtime.mySlot === "player1" ? "player2" : "player1";
  const partnerRoll = numberValue(rolls?.[otherSlot]);
  const tokens = objectValue(state["tokens"]);
  const myTokens = numberValue(tokens?.[runtime.mySlot]);
  const last = objectValue(state["lastResult"]);

  if (phase === "modifier_choice") return <Panel className="space-y-4 text-center"><Shield className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang === "ar" ? "تأثير سري" : "Private modifier"}</h2><p className="text-xs text-muted-foreground">{modifierStatus?.myLocked ? (modifierStatus.partnerLocked ? (lang === "ar" ? "الاختياران اتقفلوا؛ جاري الانتقال…" : "Both choices are locked…") : (lang === "ar" ? "اختيارك اتقفل. مستنيين الشريك…" : "Your choice is locked. Waiting for your partner…")) : (lang === "ar" ? "اختار الهجوم أو الدفاع. لن يظهر اختيارك قبل انتهاء الرميات." : "Choose Attack or Defend. It stays hidden until both rolls are final.")}</p>{!modifierStatus?.myLocked ? <div className="grid grid-cols-2 gap-2"><AhButton disabled={busy} onClick={() => onModifier("attack")}><Swords className="size-4"/>{lang === "ar" ? "هجوم" : "Attack"}</AhButton><AhButton variant="outline" disabled={busy} onClick={() => onModifier("defend")}><Shield className="size-4"/>{lang === "ar" ? "دفاع" : "Defend"}</AhButton></div> : null}</Panel>;
  if (phase === "stance") return <Panel className="space-y-4 text-center"><Flame className="mx-auto size-8 text-primary"/><h2 className="text-h3">{myTurn ? (lang === "ar" ? "اختار المخاطرة أو الأمان" : "Choose Risk or Safe") : (lang === "ar" ? "دور الشريك" : "Partner's turn")}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "المخاطرة تضاعف قوة الرمية، لكن رقم 1 يصبح خسارة بقوة صفر. الأمان يحسب الرقم كما هو." : "Risk doubles the roll, but a one busts to zero power. Safe uses the face value."}</p>{myTurn ? <div className="grid grid-cols-2 gap-2"><AhButton disabled={busy} onClick={() => onStance("risk")}>{lang === "ar" ? "مخاطرة ×2" : "Risk ×2"}</AhButton><AhButton variant="outline" disabled={busy} onClick={() => onStance("safe")}>{lang === "ar" ? "أمان" : "Safe"}</AhButton></div> : <Waiting lang={lang}/>}</Panel>;
  if (phase === "reroll") return <Panel className="space-y-4 text-center"><h2 className="text-h3">{myTurn ? (lang === "ar" ? "احتفظ أم أعد الرمية؟" : "Keep or reroll?") : (lang === "ar" ? "الشريك يراجع رميته" : "Partner is reviewing their roll")}</h2><div className="grid grid-cols-2 gap-3"><Die label={lang === "ar" ? "رميتك" : "Your roll"} value={myRoll}/><Die label={lang === "ar" ? "رمية الشريك" : "Partner roll"} value={partnerRoll}/></div>{myTurn ? <div className="grid grid-cols-2 gap-2"><AhButton variant="gold" disabled={busy} onClick={() => onReroll(false)}>{lang === "ar" ? "احتفظ · وفّر الرمز" : "Keep · Save token"}</AhButton><AhButton disabled={busy || myTokens < 1} onClick={() => onReroll(true)}><RefreshCw className="size-4"/>{lang === "ar" ? "أعد الرمية · اصرف رمزًا" : "Reroll · Spend token"}</AhButton></div> : <Waiting lang={lang}/>}</Panel>;
  if (phase === "match_result" && last) return <MatchResult result={last} runtime={runtime} busy={busy} lang={lang} onNext={onNext}/>;
  return <Panel className="text-center text-sm text-muted-foreground"><Waiting lang={lang}/></Panel>;
}

function MatchResult({ result, runtime, busy, lang, onNext }: { result: JsonObject; runtime: DoubleOrNothingRuntime; busy: boolean; lang: Lang; onNext: () => void }) {
  const winner = stringValue(result["winnerSlot"]);
  const myWin = winner === runtime.mySlot;
  const tie = !winner;
  const positionId = numberValue(result["positionId"]);
  return <Panel className="space-y-4 text-center"><Sparkles className="mx-auto size-8 text-primary"/><h2 className="text-h3">{tie ? (lang === "ar" ? "تعادل في المواجهة" : "Match tied") : myWin ? (lang === "ar" ? "كسبت المواجهة" : "You won the match") : (lang === "ar" ? "الشريك كسب المواجهة" : "Your partner won the match")}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? `القوة ${numberValue(result[runtime.mySlot === "player1" ? "powerP1" : "powerP2"])} مقابل ${numberValue(result[runtime.mySlot === "player1" ? "powerP2" : "powerP1"])} · الضرر ${numberValue(result["damage"])}` : `Power ${numberValue(result[runtime.mySlot === "player1" ? "powerP1" : "powerP2"])} vs ${numberValue(result[runtime.mySlot === "player1" ? "powerP2" : "powerP1"])} · damage ${numberValue(result["damage"])}`}</p><div className="grid grid-cols-2 gap-2 text-xs"><Pill tone="muted">P1: {stringValue(result["modifierP1"])} · {stringValue(result["stanceP1"])}</Pill><Pill tone="muted">P2: {stringValue(result["modifierP2"])} · {stringValue(result["stanceP2"])}</Pill></div>{positionId ? <div className="space-y-2"><img src={getPositionImageUrl(positionId)} alt={`#${positionId}`} className="mx-auto max-h-52 rounded-xl object-contain"/><p className="text-xs text-muted-foreground">{lang === "ar" ? "أضيفت إلى مجموعة المكافآت النهائية كاقتراح فقط." : "Added to the Final Reward Pool as a suggestion only."}</p></div> : null}{runtime.currentTurn === runtime.mySlot ? <AhButton block disabled={busy} onClick={onNext}>{lang === "ar" ? "المواجهة التالية" : "Next match"}</AhButton> : <Waiting lang={lang}/>}</Panel>;
}

function Completed({ runtime, partnerName, lang }: { runtime: DoubleOrNothingRuntime; partnerName: string | null; lang: Lang }) {
  const state = runtime.state;
  const outcome = objectValue(state["outcome"]);
  const winner = stringValue(outcome?.["winnerSlot"]);
  const finalPool = objectArray(state["finalPool"]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<"suggestion" | "soft_pass" | null>(null);
  useEffect(() => setChoice(null), [index]);
  const active = finalPool[index];
  const positionId = numberValue(active?.["positionId"]);
  const winnerText = winner === "tie" ? (lang === "ar" ? "تعادل" : "Tie") : winner === runtime.mySlot ? (lang === "ar" ? "أنت الفائز" : "You win") : `${partnerName ?? (lang === "ar" ? "الشريك" : "Partner")} ${lang === "ar" ? "هو الفائز" : "wins"}`;
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><Trophy className="mx-auto size-10 text-primary"/><h2 className="text-h2">{winnerText}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "تم الحسم بالصحة ثم النقاط. المكافآت أدناه اقتراحات فقط." : "Health, then points, decided the winner. Rewards below are suggestions only."}</p></Panel>{positionId ? <Panel className="space-y-3"><img src={getPositionImageUrl(positionId)} alt={`#${positionId}`} className="mx-auto max-h-[42vh] w-full rounded-xl object-contain"/><p className="text-center text-xs text-muted-foreground">{choice === "soft_pass" ? (lang === "ar" ? "التمرير الهادئ بلا عقوبة." : "Soft Pass with no penalty.") : choice === "suggestion" ? (lang === "ar" ? "مقبولة كاقتراح فقط؛ التنفيذ يحتاج موافقة جديدة." : "Accepted only as a suggestion; execution needs fresh consent.") : `${index + 1}/${finalPool.length}`}</p><div className="grid grid-cols-3 gap-2"><AhButton size="sm" onClick={() => setChoice("suggestion")}>{lang === "ar" ? "قبول كاقتراح" : "Accept suggestion"}</AhButton><AhButton size="sm" variant="outline" onClick={() => { setIndex((value) => (value + 1) % finalPool.length); setChoice(null); }}>{lang === "ar" ? "تغيير" : "Change"}</AhButton><AhButton size="sm" variant="ghost" onClick={() => setChoice("soft_pass")}>{lang === "ar" ? "تمرير هادئ" : "Soft Pass"}</AhButton></div></Panel> : null}</div>;
}

function PlayerCard({ name, health, tokens, points, active }: { name: string; health: number; tokens: number; points: number; active: boolean }) {
  return <Panel className={`space-y-2 p-3 text-center ${active ? "border-primary/50 bg-primary/5" : ""}`}><p className="truncate text-xs font-bold">{name}</p><div className="flex items-center justify-center gap-1 text-xl font-black text-primary"><HeartPulse className="size-4"/>{health}</div><p className="flex items-center justify-center gap-1 text-[10px] text-muted-foreground"><Flame className="size-3" aria-hidden /> {tokens} · {points} pts</p></Panel>;
}

function Die({ label, value }: { label: string; value: number }) { return <div className="space-y-2"><p className="text-xs font-semibold text-muted-foreground">{label}</p><div className="flex justify-center"><Dice3D value={value || null} rolling={false} disabled onRoll={() => undefined} label={label}/></div></div>; }
function Waiting({ lang }: { lang: Lang }) { return <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "مستنيين الشريك…" : "Waiting for your partner…"}</p>; }
function ConsentNote({ lang }: { lang: Lang }) { return <Panel className="border-success/30 bg-success/5 p-3 text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "الـModifier السري وحده خاص حتى الكشف. أي Position تأتي من الاختيارات المشتركة فقط، ولا تعني التنفيذ؛ Change والتمرير الهادئ بلا عقوبة." : "Only the secret modifier stays private until reveal. Positions come only from mutual choices and never imply execution; Change and Soft Pass have no penalty."}</Panel>; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function objectArray(value: unknown): JsonObject[] { return Array.isArray(value) ? value.map(objectValue).filter((item): item is JsonObject => item !== null) : []; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function ErrorText({ text }: { text: string }) { return <p className="text-xs font-semibold text-destructive">{text}</p>; }
