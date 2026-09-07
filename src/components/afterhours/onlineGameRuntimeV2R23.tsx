import { Briefcase, DoorOpen, Eye, KeyRound, Play, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { AhButton, Panel, Pill, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R22RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R22";
import { MIDNIGHT_HEIST_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  consentRemoteMidnightHeistV2,
  endRemoteMidnightHeistV2,
  startRemoteMidnightHeistV2,
  submitRemoteMidnightHeistV2,
  useRemoteMidnightHeistV2,
  type MidnightHeistPrivateStatus,
  type MidnightHeistRuntime,
} from "@/lib/remote/remoteMidnightHeistV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

const STAGES = [
  { ar: "الاستطلاع", en: "Recon" },
  { ar: "الإشارة", en: "Signal" },
  { ar: "شبكة الليزر", en: "Laser Grid" },
  { ar: "الخروج", en: "Extraction" },
] as const;

const OPTION_LABELS: Record<string, { ar: string; en: string }> = {
  roof: { ar: "السطح", en: "Roof" }, alley: { ar: "الممر", en: "Alley" }, tunnel: { ar: "النفق", en: "Tunnel" },
  moon: { ar: "القمر", en: "Moon" }, ember: { ar: "الجمر", en: "Ember" }, echo: { ar: "الصدى", en: "Echo" },
  bridge: { ar: "الجسر", en: "Bridge" }, river: { ar: "النهر", en: "River" }, market: { ar: "السوق", en: "Market" },
};

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteMidnightHeistV2(session.currentGame === MIDNIGHT_HEIST_GAME_ID ? session.sessionId : null, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isSelection = !session.currentGame && lobby.status?.lockedGame === MIDNIGHT_HEIST_GAME_ID;
  const isRuntime = session.currentGame === MIDNIGHT_HEIST_GAME_ID;

  if (!isSelection && !isRuntime) return <R22RuntimePanel session={session} lang={lang} />;
  if (isSelection) return <section className="mt-5"><SectionTitle>Midnight Heist</SectionTitle><Panel className="space-y-4 border-primary/35 text-center"><Briefcase className="mx-auto size-10 text-primary"/><h2 className="text-lg font-bold">{lang === "ar" ? "مهمة ألغاز غير متماثلة لأتنين" : "A two-player asymmetric puzzle mission"}</h2><p className="text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "أربع مراحل؛ واحد يرى الدليل الخاص والآخر ينفذ، ثم تتبدل الأدوار تلقائيًا. كل محاولة آمنة وبلا خصم." : "Four stages: one partner receives the private clue while the other acts, then roles alternate automatically. Every retry is penalty-free."}</p><ConsentNote lang={lang}/><AhButton block size="lg" disabled={busy} onClick={async () => { setBusy(true); const result = await startRemoteMidnightHeistV2(session.sessionId, session.revision); setLocalError(result.error); setBusy(false); }}><Play className="size-4"/>{busy ? (lang === "ar" ? "جاري تجهيز المهمة…" : "Preparing the mission…") : (lang === "ar" ? "ابدأوا المهمة" : "Start the heist")}</AhButton>{localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""}/> : null}</Panel></section>;

  if (api.loading && !api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة المهمة…" : "Syncing the mission…"}</Panel>;
  if (!api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة المهمة…" : "Waiting for mission state…"}</Panel>;

  const runtime = api.runtime;
  const stage = numberValue(runtime.state["stage"]) || 1;
  const score = numberValue(runtime.state["teamScore"]);
  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true); setLocalError(null);
    const result = await action(); setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  return <section className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><SectionTitle>Midnight Heist</SectionTitle><Pill tone="gold">{lang === "ar" ? `مرحلة ${Math.min(stage,4)}/4 · ${score} نقطة` : `Stage ${Math.min(stage,4)}/4 · ${score} pts`}</Pill></div>{runtime.status === "completed" || stringValue(runtime.state["phase"]) === "complete" ? <Completed runtime={runtime} lang={lang}/> : <MissionPanel runtime={runtime} status={api.privateStatus} busy={busy} lang={lang} onSubmit={(answer) => void run(() => submitRemoteMidnightHeistV2(runtime, answer))}/>} {runtime.status === "active" ? <div className="grid grid-cols-2 gap-2"><AhButton size="sm" variant="outline" disabled={busy} onClick={() => void run(() => consentRemoteMidnightHeistV2(runtime, "change"))}><RefreshCw className="size-4"/>Change</AhButton><AhButton size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => consentRemoteMidnightHeistV2(runtime, "soft_pass"))}>Soft Pass</AhButton></div> : null}<ConsentNote lang={lang}/><AhButton block size="sm" variant="outline" disabled={busy} onClick={() => void run(() => endRemoteMidnightHeistV2(runtime.sessionId, runtime.sessionRevision))}><DoorOpen className="size-4"/>{lang === "ar" ? "إنهاء بدون عقوبة" : "End without penalty"}</AhButton>{localError || api.error ? <ErrorText text={localError ?? api.error ?? ""}/> : null}</section>;
}

function MissionPanel({ runtime, status, busy, lang, onSubmit }: { runtime: MidnightHeistRuntime; status: MidnightHeistPrivateStatus | null; busy: boolean; lang: Lang; onSubmit: (answer: string) => void }) {
  const [code, setCode] = useState("");
  const stage = status?.stage ?? (numberValue(runtime.state["stage"]) || 1);
  const attempt = status?.attempt ?? (numberValue(runtime.state["attempt"]) || 1);
  useEffect(() => setCode(""), [stage, attempt]);
  const last = objectValue(runtime.state["lastResult"]);
  const stageName = STAGES[Math.max(0, Math.min(stage - 1, 3))] ?? STAGES[0];
  if (!status) return <Panel className="text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري تحميل دورك…" : "Loading your role…"}</Panel>;
  if (status.role === "guide") return <div className="space-y-4"><Panel className="space-y-4 text-center"><Eye className="mx-auto size-9 text-primary"/><Pill tone="gold">{lang === "ar" ? `${stageName.ar} · المرشد · محاولة ${attempt}` : `${stageName.en} · Guide · Attempt ${attempt}`}</Pill><h2 className="text-h3">{lang === "ar" ? "الدليل ظاهر لك وحدك" : "Only you can see this clue"}</h2><p className="rounded-xl border border-primary/25 bg-primary/5 p-4 text-sm font-bold leading-relaxed">{lang === "ar" ? status.clue?.ar : status.clue?.en}</p><p className="text-xs text-muted-foreground">{lang === "ar" ? "اشرح الدليل لشريكك بالكلام من غير ما تعرض الشاشة أو تقول الإجابة مباشرة." : "Describe the clue aloud without showing the screen or stating the answer directly."}</p></Panel><ResultNote result={stringValue(last?.["result"])} lang={lang}/><Waiting lang={lang}/></div>;
  return <div className="space-y-4"><Panel className="space-y-4 text-center"><KeyRound className="mx-auto size-9 text-primary"/><Pill tone="gold">{lang === "ar" ? `${stageName.ar} · المنفّذ · محاولة ${attempt}` : `${stageName.en} · Operative · Attempt ${attempt}`}</Pill><h2 className="text-h3">{lang === "ar" ? "استمع للمرشد ثم نفّذ" : "Listen to the guide, then act"}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "الإجابة الصحيحة لا تظهر على جهازك. الخطأ يعيد المحاولة فقط بلا خسارة." : "The answer is never shown on your device. A miss only retries with no loss."}</p>{status.inputKind === "code" ? <><input value={code} onChange={(event) => setCode(event.target.value.replace(/[^1-4]/g, "").slice(0,4))} inputMode="numeric" aria-label={lang === "ar" ? "تسلسل الليزر" : "Laser sequence"} placeholder="1234" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-xl font-black tracking-[0.5em] outline-none focus:ring-2 focus:ring-ring"/><AhButton block disabled={busy || code.length !== 4} onClick={() => onSubmit(code)}>{lang === "ar" ? "ثبّت التسلسل" : "Lock sequence"}</AhButton></> : <div className="grid grid-cols-3 gap-2">{status.options.map((option) => <AhButton key={option} size="sm" variant="outline" disabled={busy} onClick={() => onSubmit(option)}>{optionLabel(option, lang)}</AhButton>)}</div>}</Panel><ResultNote result={stringValue(last?.["result"])} lang={lang}/></div>;
}

function Completed({ runtime, lang }: { runtime: MidnightHeistRuntime; lang: Lang }) {
  const journey = objectArray(runtime.state["journey"]); const score = numberValue(runtime.state["teamScore"]);
  return <div className="space-y-4"><Panel className="space-y-3 text-center"><Sparkles className="mx-auto size-10 text-primary"/><h2 className="text-h2">{lang === "ar" ? "المهمة اكتملت" : "Mission complete"}</h2><Pill tone="gold">{lang === "ar" ? `${score} نقطة تعاون` : `${score} co-op points`}</Pill><p className="text-xs text-muted-foreground">{lang === "ar" ? "نجاح مشترك بلا فائز فردي. النقاط للمرح فقط وليست موافقة على تنفيذ أي شيء." : "A shared finish with no individual winner. Points are only for fun and never execution consent."}</p></Panel>{journey.map((entry,index) => <Panel key={index} className="flex items-center justify-between p-3"><span className="text-xs font-bold">{lang === "ar" ? `المرحلة ${index + 1}` : `Stage ${index + 1}`}</span><Pill tone="muted">{resultLabel(stringValue(entry["result"]), lang)}</Pill></Panel>)}</div>;
}

function ResultNote({ result, lang }: { result: string | null; lang: Lang }) { if (!result) return null; return <p className="rounded-xl bg-muted p-2 text-center text-xs font-semibold text-muted-foreground">{resultLabel(result, lang)}</p>; }
function Waiting({ lang }: { lang: Lang }) { return <Panel className="flex items-center justify-center gap-2 p-3 text-center text-xs font-semibold text-muted-foreground"><ShieldCheck className="size-4 text-primary"/>{lang === "ar" ? "مستنيين شريكك… تقدروا تعملوا Change أو Soft Pass في أي وقت." : "Waiting for your partner… Change and Soft Pass stay available."}</Panel>; }
function ConsentNote({ lang }: { lang: Lang }) { return <Panel className="border-primary/20 bg-primary/5 p-3 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="mb-1 inline size-4 text-primary"/> {lang === "ar" ? "الدليل والإجابة في حالة سرية على السيرفر ولا يُعرضان للدور الآخر. Change وSoft Pass والإنهاء بلا عقوبة، والنتيجة ليست موافقة تنفيذ." : "The clue and answer stay in server-side private state and are never shown to the other role. Change, Soft Pass, and ending are penalty-free; results are not execution consent."}</Panel>; }
function optionLabel(value: string, lang: Lang) { const label=OPTION_LABELS[value]; return label ? label[lang] : value; }
function resultLabel(value: string | null, lang: Lang) { if(value==="solved")return lang==="ar"?"تم الحل":"Solved";if(value==="retry")return lang==="ar"?"محاولة جديدة بلا خصم":"Retry without penalty";if(value==="changed")return lang==="ar"?"تم تغيير اللغز":"Puzzle changed";return "Soft Pass"; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function objectArray(value: unknown): JsonObject[] { return Array.isArray(value) ? value.map(objectValue).filter((item): item is JsonObject => item !== null) : []; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function ErrorText({ text }: { text: string }) { return <p className="text-xs font-semibold text-destructive">{text}</p>; }
