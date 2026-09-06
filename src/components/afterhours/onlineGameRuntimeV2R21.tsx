import { DoorOpen, Footprints, GitFork, HeartHandshake, Play, RefreshCw, Sparkles } from "lucide-react";
import { useState } from "react";
import { AhButton, Panel, Pill, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R20RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R20";
import { CROSSROADS_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  changeRemoteCrossroadsSceneV2,
  endRemoteCrossroadsV2,
  nextRemoteCrossroadsChapterV2,
  startRemoteCrossroadsV2,
  submitRemoteCrossroadsChoiceV2,
  useRemoteCrossroadsV2,
  type CrossroadsChoice,
  type CrossroadsRuntime,
} from "@/lib/remote/remoteCrossroadsV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

const SCENES = [
  { aAr: "طريق هادئ نتكلم فيه", bAr: "طريق مرح نضحك فيه", aEn: "A calm road to talk", bEn: "A playful road to laugh" },
  { aAr: "نسترجع ذكرى جميلة", bAr: "نتخيل مغامرة جديدة", aEn: "Revisit a warm memory", bEn: "Imagine a new adventure" },
  { aAr: "نختار الراحة والبساطة", bAr: "نضيف مفاجأة صغيرة", aEn: "Choose comfort and simplicity", bEn: "Add a small surprise" },
  { aAr: "نشارك امتنانًا", bAr: "نشارك أمنية", aEn: "Share gratitude", bEn: "Share a wish" },
  { aAr: "نختم بلحظة هادئة", bAr: "نختم بوعد لطيف", aEn: "Close with a quiet moment", bEn: "Close with a kind promise" },
] as const;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteCrossroadsV2(session.currentGame === CROSSROADS_GAME_ID ? session.sessionId : null, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isSelection = !session.currentGame && lobby.status?.lockedGame === CROSSROADS_GAME_ID;
  const isRuntime = session.currentGame === CROSSROADS_GAME_ID;

  if (!isSelection && !isRuntime) return <R20RuntimePanel session={session} lang={lang} />;

  if (isSelection) {
    return <section className="mt-5"><SectionTitle>Crossroads</SectionTitle><Panel className="space-y-4 border-primary/35 text-center"><GitFork className="mx-auto size-10 text-primary"/><h2 className="text-lg font-bold">{lang === "ar" ? "خمس مفترقات تصنع حكايتكم سوا" : "Five crossroads shape your story together"}</h2><p className="text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "في كل فصل يختار كل طرف طريقًا في السر. التطابق يقوي التناغم، والاختلاف ينقلكم لجسر محايد بلا خسارة." : "Each chapter gives both partners a private path choice. A match builds harmony; a mismatch takes a neutral bridge with no loss."}</p><ConsentNote lang={lang}/><AhButton block size="lg" disabled={busy} onClick={async () => { setBusy(true); const result = await startRemoteCrossroadsV2(session.sessionId, session.revision); setLocalError(result.error); setBusy(false); }}><Play className="size-4"/>{busy ? (lang === "ar" ? "جاري فتح الطريق…" : "Opening the road…") : (lang === "ar" ? "ابدأوا الحكاية" : "Start the story")}</AhButton>{localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""}/> : null}</Panel></section>;
  }

  if (api.loading && !api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة الطريق…" : "Syncing the path…"}</Panel>;
  if (!api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة…" : "Waiting for game state…"}</Panel>;

  const runtime = api.runtime;
  const state = runtime.state;
  const chapter = numberValue(state["chapter"]) || 1;
  const harmony = numberValue(state["harmony"]);
  const phase = stringValue(state["phase"]);
  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true); setLocalError(null);
    const result = await action(); setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  return <section className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><SectionTitle>Crossroads</SectionTitle><Pill tone="gold">{lang === "ar" ? `الفصل ${Math.min(chapter, 5)}/5 · تناغم ${harmony}` : `Chapter ${Math.min(chapter, 5)}/5 · Harmony ${harmony}`}</Pill></div>{runtime.status === "completed" || phase === "complete" ? <Completed runtime={runtime} lang={lang}/> : <PhasePanel runtime={runtime} status={api.choiceStatus} busy={busy} lang={lang} onChoose={(value) => void run(async () => { const result = await submitRemoteCrossroadsChoiceV2(runtime, value); return { error: result.error }; })} onChange={() => void run(() => changeRemoteCrossroadsSceneV2(runtime))} onNext={() => void run(() => nextRemoteCrossroadsChapterV2(runtime))}/>}<ConsentNote lang={lang}/><AhButton block size="sm" variant="outline" disabled={busy} onClick={() => void run(() => endRemoteCrossroadsV2(runtime.sessionId, runtime.sessionRevision))}><DoorOpen className="size-4"/>{lang === "ar" ? "إنهاء بدون عقوبة" : "End without penalty"}</AhButton>{localError || api.error ? <ErrorText text={localError ?? api.error ?? ""}/> : null}</section>;
}

function PhasePanel({ runtime, status, busy, lang, onChoose, onChange, onNext }: { runtime: CrossroadsRuntime; status: { myLocked: boolean; partnerLocked: boolean } | null; busy: boolean; lang: Lang; onChoose: (value: CrossroadsChoice) => void; onChange: () => void; onNext: () => void }) {
  const phase = stringValue(runtime.state["phase"]);
  const chapter = Math.min(numberValue(runtime.state["chapter"]) || 1, 5);
  const scene = SCENES[chapter - 1] ?? SCENES[0];
  const last = objectValue(runtime.state["lastResult"]);
  if (phase === "choice") return <Panel className="space-y-4 text-center"><Footprints className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang === "ar" ? `المفترق ${chapter}` : `Crossroad ${chapter}`}</h2><p className="text-xs text-muted-foreground">{status?.myLocked ? (status.partnerLocked ? (lang === "ar" ? "الاختياران اتقفلوا؛ جاري تحديد الطريق…" : "Both choices are locked; resolving the path…") : (lang === "ar" ? "اختيارك محفوظ بسرية. مستنيين شريكك…" : "Your choice is private. Waiting for your partner…")) : (lang === "ar" ? "اختيارك لا يظهر لشريكك، ولا توجد إجابة صحيحة أو خسارة." : "Your choice stays hidden. There is no wrong answer or penalty.")}</p>{!status?.myLocked ? <div className="space-y-2"><AhButton block disabled={busy} onClick={() => onChoose("path_a")}>{lang === "ar" ? scene.aAr : scene.aEn}</AhButton><AhButton block variant="outline" disabled={busy} onClick={() => onChoose("path_b")}>{lang === "ar" ? scene.bAr : scene.bEn}</AhButton><AhButton block variant="ghost" disabled={busy} onClick={() => onChoose("soft_pass")}>Soft Pass</AhButton></div> : <Waiting lang={lang}/>}<AhButton block size="sm" variant="outline" disabled={busy} onClick={onChange}><RefreshCw className="size-4"/>{lang === "ar" ? "Change · غيّر المشهد" : "Change scene"}</AhButton></Panel>;
  if (phase === "chapter_result" && last) {
    const result = stringValue(last["result"]);
    const route = stringValue(last["route"]);
    const heading = result === "aligned" ? (lang === "ar" ? "اخترتم نفس الطريق" : "You chose the same path") : result === "bridge" ? (lang === "ar" ? "لقيتم جسرًا مشتركًا" : "You found a shared bridge") : result === "soft_pass" ? (lang === "ar" ? "مررتم المفترق بهدوء" : "You softly passed this crossroad") : (lang === "ar" ? "غيّرتم المشهد" : "You changed the scene");
    const routeText = route === "path_a" ? (lang === "ar" ? scene.aAr : scene.aEn) : route === "path_b" ? (lang === "ar" ? scene.bAr : scene.bEn) : (lang === "ar" ? "جسر محايد يحفظ راحة الطرفين" : "A neutral bridge that keeps both partners comfortable");
    return <Panel className="space-y-4 text-center"><Sparkles className="mx-auto size-8 text-primary"/><h2 className="text-h3">{heading}</h2><p className="text-sm leading-relaxed text-muted-foreground">{routeText}</p><p className="text-xs text-muted-foreground">{lang === "ar" ? "لم يتم كشف الاختيارات الفردية أو تسجيل سبب للتغيير أو التمرير." : "Individual choices and reasons for changing or passing were not exposed."}</p>{runtime.currentTurn === runtime.mySlot ? <AhButton block disabled={busy} onClick={onNext}>{lang === "ar" ? "المفترق التالي" : "Next crossroad"}</AhButton> : <Waiting lang={lang}/>}</Panel>;
  }
  return <Panel className="text-center"><Waiting lang={lang}/></Panel>;
}

function Completed({ runtime, lang }: { runtime: CrossroadsRuntime; lang: Lang }) {
  const harmony = numberValue(runtime.state["harmony"]);
  const journey = objectArray(runtime.state["journey"]);
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><HeartHandshake className="mx-auto size-10 text-primary"/><h2 className="text-h2">{lang === "ar" ? "حكايتكم اكتملت" : "Your story is complete"}</h2><Pill tone="gold">{lang === "ar" ? `تناغم ${harmony} من 5` : `Harmony ${harmony} of 5`}</Pill><p className="text-xs text-muted-foreground">{lang === "ar" ? "المؤشر للمرح فقط، وليس تقييمًا للعلاقة. كل النتائج اقتراحات بلا موافقة تنفيذ." : "The score is only for fun, never a relationship rating. Every result is a suggestion without execution consent."}</p></Panel><div className="space-y-2">{journey.map((entry, index) => <Panel key={index} className="flex items-center justify-between gap-3 p-3"><span className="text-xs font-bold">{lang === "ar" ? `الفصل ${index + 1}` : `Chapter ${index + 1}`}</span><Pill tone="muted">{resultLabel(stringValue(entry["result"]), lang)}</Pill></Panel>)}</div></div>;
}

function resultLabel(value: string | null, lang: Lang) { if (value === "aligned") return lang === "ar" ? "تناغم" : "Aligned"; if (value === "bridge") return lang === "ar" ? "جسر" : "Bridge"; if (value === "changed") return lang === "ar" ? "تغيير" : "Changed"; return "Soft Pass"; }
function Waiting({ lang }: { lang: Lang }) { return <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "مستنيين الشريك…" : "Waiting for your partner…"}</p>; }
function ConsentNote({ lang }: { lang: Lang }) { return <Panel className="border-success/30 bg-success/5 p-3 text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "الاختيارات الفردية لا تظهر مطلقًا. النتيجة ليست موافقة على أي تنفيذ؛ Change وSoft Pass وإنهاء اللعبة متاحة بلا عقوبة." : "Individual choices are never exposed. A result is not consent to perform anything; Change, Soft Pass, and ending are always penalty-free."}</Panel>; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function objectArray(value: unknown): JsonObject[] { return Array.isArray(value) ? value.map(objectValue).filter((item): item is JsonObject => item !== null) : []; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function ErrorText({ text }: { text: string }) { return <p className="text-xs font-semibold text-destructive">{text}</p>; }
