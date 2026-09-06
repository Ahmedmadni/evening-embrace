import { DoorOpen, Dices, KeyRound, LockKeyhole, Play, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { AhButton, Panel, Pill, SectionTitle } from "@/components/afterhours/base";
import { Dice3D } from "@/components/afterhours/dice3d";
import { OnlineGameRuntimeV2Panel as R21RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R21";
import { THE_VAULT_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  chooseRemoteVaultKeyV2,
  consentRemoteVaultV2,
  endRemoteVaultV2,
  rollRemoteVaultDieV2,
  startRemoteVaultV2,
  submitRemoteVaultCodeV2,
  useRemoteVaultV2,
  type VaultKeyChoice,
  type VaultRuntime,
} from "@/lib/remote/remoteVaultV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteVaultV2(session.currentGame === THE_VAULT_GAME_ID ? session.sessionId : null, session.revision);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const isSelection = !session.currentGame && lobby.status?.lockedGame === THE_VAULT_GAME_ID;
  const isRuntime = session.currentGame === THE_VAULT_GAME_ID;

  if (!isSelection && !isRuntime) return <R21RuntimePanel session={session} lang={lang} />;
  if (isSelection) return <section className="mt-5"><SectionTitle>The Vault</SectionTitle><Panel className="space-y-4 border-primary/35 text-center"><LockKeyhole className="mx-auto size-10 text-primary"/><h2 className="text-lg font-bold">{lang === "ar" ? "افتحوا ثلاثة أقفال بالتعاون" : "Open three locks together"}</h2><p className="text-xs leading-relaxed text-muted-foreground">{lang === "ar" ? "اجمعوا أجزاء الشفرة، اجتازوا قفل النرد، ثم اختاروا المفتاح السري نفسه. المحاولات مفتوحة بلا خصم." : "Combine code clues, beat the dice lock, then privately choose the same key. Retries are unlimited and penalty-free."}</p><ConsentNote lang={lang}/><AhButton block size="lg" disabled={busy} onClick={async () => { setBusy(true); const result = await startRemoteVaultV2(session.sessionId, session.revision); setLocalError(result.error); setBusy(false); }}><Play className="size-4"/>{busy ? (lang === "ar" ? "جاري تجهيز الخزنة…" : "Preparing the vault…") : (lang === "ar" ? "ابدأوا فتح الخزنة" : "Start opening")}</AhButton>{localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""}/> : null}</Panel></section>;

  if (api.loading && !api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة الخزنة…" : "Syncing the vault…"}</Panel>;
  if (!api.runtime) return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة…" : "Waiting for game state…"}</Panel>;

  const runtime = api.runtime;
  const phase = stringValue(runtime.state["phase"]);
  const opened = numberValue(runtime.state["locksOpened"]);
  const attempt = numberValue(runtime.state["attempt"]) || 1;
  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true); setLocalError(null);
    const result = await action(); setLocalError(result.error);
    if (!result.error) await api.refresh();
    setBusy(false);
  };

  return <section className="mt-6 space-y-4"><div className="flex items-center justify-between gap-3"><SectionTitle>The Vault</SectionTitle><Pill tone="gold">{lang === "ar" ? `${opened}/3 أقفال · محاولة ${attempt}` : `${opened}/3 locks · Attempt ${attempt}`}</Pill></div>{runtime.status === "completed" || phase === "complete" ? <Completed runtime={runtime} lang={lang}/> : <LockPanel runtime={runtime} status={api.privateStatus} busy={busy} lang={lang} onCode={(code) => void run(async () => { const result = await submitRemoteVaultCodeV2(runtime, code); return { error: result.error }; })} onRoll={() => void run(() => rollRemoteVaultDieV2(runtime))} onKey={(key) => void run(async () => { const result = await chooseRemoteVaultKeyV2(runtime, key); return { error: result.error }; })}/>} {runtime.status === "active" ? <div className="grid grid-cols-2 gap-2"><AhButton size="sm" variant="outline" disabled={busy} onClick={() => void run(() => consentRemoteVaultV2(runtime, "change"))}><RefreshCw className="size-4"/>{lang === "ar" ? "Change" : "Change"}</AhButton><AhButton size="sm" variant="ghost" disabled={busy} onClick={() => void run(() => consentRemoteVaultV2(runtime, "soft_pass"))}>Soft Pass</AhButton></div> : null}<ConsentNote lang={lang}/><AhButton block size="sm" variant="outline" disabled={busy} onClick={() => void run(() => endRemoteVaultV2(runtime.sessionId, runtime.sessionRevision))}><DoorOpen className="size-4"/>{lang === "ar" ? "إنهاء بدون عقوبة" : "End without penalty"}</AhButton>{localError || api.error ? <ErrorText text={localError ?? api.error ?? ""}/> : null}</section>;
}

function LockPanel({ runtime, status, busy, lang, onCode, onRoll, onKey }: { runtime: VaultRuntime; status: { attempt: number; hint: { index: number; digit: number }[]; myLocked: boolean; partnerLocked: boolean } | null; busy: boolean; lang: Lang; onCode: (code: string) => void; onRoll: () => void; onKey: (key: VaultKeyChoice) => void }) {
  const phase = stringValue(runtime.state["phase"]);
  const last = objectValue(runtime.state["lastResult"]);
  if (phase === "sequence") return <SequenceLock status={status} last={last} busy={busy} lang={lang} onCode={onCode}/>;
  if (phase === "dice") {
    const dice = objectValue(runtime.state["dice"]);
    const mine = numberValue(dice?.[runtime.mySlot]);
    const otherSlot = runtime.mySlot === "player1" ? "player2" : "player1";
    const partner = numberValue(dice?.[otherSlot]);
    return <Panel className="space-y-4 text-center"><Dices className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang === "ar" ? "القفل الثاني · النرد" : "Lock two · Dice"}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "كل طرف يرمي مرة. مجموع 7 أو أكثر يفتح القفل؛ وأي نتيجة أقل تعيد المحاولة بلا خصم." : "Each partner rolls once. A total of seven or more opens the lock; lower totals retry without penalty."}</p><ResultNote result={stringValue(last?.["result"])} lock={stringValue(last?.["lock"])} lang={lang}/><div className="grid grid-cols-2 gap-3"><Die label={lang === "ar" ? "رميتك" : "Your roll"} value={mine}/><Die label={lang === "ar" ? "رمية الشريك" : "Partner roll"} value={partner}/></div>{mine ? <Waiting lang={lang}/> : <AhButton block disabled={busy} onClick={onRoll}>{lang === "ar" ? "ارمِ النرد" : "Roll the die"}</AhButton>}</Panel>;
  }
  if (phase === "key") return <Panel className="space-y-4 text-center"><KeyRound className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang === "ar" ? "القفل الثالث · المفتاح السري" : "Lock three · Secret key"}</h2><p className="text-xs text-muted-foreground">{status?.myLocked ? (status.partnerLocked ? (lang === "ar" ? "الاختياران اتقفلوا؛ جاري الفتح…" : "Both choices are locked…") : (lang === "ar" ? "مفتاحك محفوظ في السر. مستنيين الشريك…" : "Your key is private. Waiting for your partner…")) : (lang === "ar" ? "اختاروا نفس المفتاح. عدم التطابق يعيد المحاولة فقط ولا يكشف اختيار أي طرف." : "Choose the same key. A mismatch only retries and never exposes either choice.")}</p><ResultNote result={stringValue(last?.["result"])} lock={stringValue(last?.["lock"])} lang={lang}/>{!status?.myLocked ? <div className="grid grid-cols-3 gap-2"><KeyButton label="Bronze" value="bronze" busy={busy} onKey={onKey}/><KeyButton label="Silver" value="silver" busy={busy} onKey={onKey}/><KeyButton label="Gold" value="gold" busy={busy} onKey={onKey}/></div> : <Waiting lang={lang}/>}</Panel>;
  return <Panel className="text-center"><Waiting lang={lang}/></Panel>;
}

function SequenceLock({ status, last, busy, lang, onCode }: { status: { attempt: number; hint: { index: number; digit: number }[]; myLocked: boolean; partnerLocked: boolean } | null; last: JsonObject | null; busy: boolean; lang: Lang; onCode: (code: string) => void }) {
  const [code, setCode] = useState("");
  useEffect(() => setCode(""), [status?.attempt, status?.myLocked]);
  return <Panel className="space-y-4 text-center"><LockKeyhole className="mx-auto size-8 text-primary"/><h2 className="text-h3">{lang === "ar" ? "القفل الأول · الشفرة المشتركة" : "Lock one · Shared code"}</h2><p className="text-xs text-muted-foreground">{lang === "ar" ? "أنت ترى رقمين فقط من شفرة مكونة من 4 أرقام. شاركهما بالكلام مع شريكك ثم أدخل كل منكما الشفرة كاملة." : "You see only two digits of a four-digit code. Share them verbally, then each submit the full code."}</p><div className="grid grid-cols-4 gap-2">{[1,2,3,4].map((index) => { const digit=status?.hint.find((item) => item.index===index)?.digit; return <div key={index} className="rounded-xl border border-border bg-surface p-3 text-xl font-black text-primary">{digit ?? "?"}</div>; })}</div><ResultNote result={stringValue(last?.["result"])} lock={stringValue(last?.["lock"])} lang={lang}/>{status?.myLocked ? <Waiting lang={lang}/> : <><input value={code} onChange={(event) => setCode(event.target.value.replace(/[^1-4]/g, "").slice(0,4))} inputMode="numeric" aria-label={lang === "ar" ? "الشفرة الكاملة" : "Full code"} placeholder="1234" className="w-full rounded-xl border border-border bg-background px-4 py-3 text-center text-xl font-black tracking-[0.5em] outline-none focus:ring-2 focus:ring-ring"/><AhButton block disabled={busy || code.length!==4} onClick={() => onCode(code)}>{lang === "ar" ? "اقفل إجابتي" : "Lock my answer"}</AhButton></>}</Panel>;
}

function Completed({ runtime, lang }: { runtime: VaultRuntime; lang: Lang }) { const journey=objectArray(runtime.state["journey"]); const opened=numberValue(runtime.state["locksOpened"]); return <div className="space-y-4"><Panel className="space-y-3 text-center"><Sparkles className="mx-auto size-10 text-primary"/><h2 className="text-h2">{lang === "ar" ? "الخزنة اتفتحت" : "The Vault is open"}</h2><Pill tone="gold">{lang === "ar" ? `${opened} أقفال فُتحت بالتعاون` : `${opened} locks opened together`}</Pill><p className="text-xs text-muted-foreground">{lang === "ar" ? "نجاح تعاوني بلا فائز فردي، ولا تمثل النتيجة موافقة على تنفيذ أي شيء." : "A cooperative finish with no individual winner; the result is not consent to perform anything."}</p></Panel>{journey.map((entry,index)=><Panel key={index} className="flex items-center justify-between p-3"><span className="text-xs font-bold">{lockLabel(stringValue(entry["lock"]),lang)}</span><Pill tone="muted">{resultLabel(stringValue(entry["result"]),lang)}</Pill></Panel>)}</div>; }
function ResultNote({ result, lock, lang }: { result: string | null; lock: string | null; lang: Lang }) { if (!result) return null; return <p className="rounded-xl bg-muted p-2 text-xs font-semibold text-muted-foreground">{lockLabel(lock,lang)} · {resultLabel(result,lang)}</p>; }
function KeyButton({ label, value, busy, onKey }: { label: string; value: VaultKeyChoice; busy: boolean; onKey: (value: VaultKeyChoice) => void }) { return <AhButton size="sm" variant={value==="gold"?"gold":"outline"} disabled={busy} onClick={() => onKey(value)}>{label}</AhButton>; }
function Die({ label, value }: { label: string; value: number }) { return <div className="space-y-2"><p className="text-xs font-semibold text-muted-foreground">{label}</p><div className="flex justify-center"><Dice3D value={value||null} rolling={false} disabled onRoll={() => undefined} label={label}/></div></div>; }
function Waiting({ lang }: { lang: Lang }) { return <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "مستنيين الشريك…" : "Waiting for your partner…"}</p>; }
function ConsentNote({ lang }: { lang: Lang }) { return <Panel className="border-success/30 bg-success/5 p-3 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="me-1 inline size-4 text-success"/>{lang === "ar" ? "الإجابات والمفاتيح الفردية تُحذف بعد كل محاولة ولا تظهر للشريك. Change وSoft Pass والإنهاء بلا عقوبة، والنتيجة ليست موافقة تنفيذ." : "Individual codes and keys are discarded after each attempt and never shown. Change, Soft Pass, and ending are penalty-free; results are not execution consent."}</Panel>; }
function lockLabel(value: string | null, lang: Lang) { if(value==="sequence")return lang==="ar"?"الشفرة":"Code";if(value==="dice")return lang==="ar"?"النرد":"Dice";if(value==="key")return lang==="ar"?"المفتاح":"Key";return lang==="ar"?"الخزنة":"Vault"; }
function resultLabel(value: string | null, lang: Lang) { if(value==="opened")return lang==="ar"?"مفتوح":"Opened";if(value==="retry")return lang==="ar"?"محاولة جديدة بلا خصم":"Retry without penalty";if(value==="changed")return lang==="ar"?"تم التغيير":"Changed";return "Soft Pass"; }
function objectValue(value: unknown): JsonObject | null { return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null; }
function objectArray(value: unknown): JsonObject[] { return Array.isArray(value) ? value.map(objectValue).filter((item): item is JsonObject => item!==null) : []; }
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number { return typeof value === "number" && Number.isFinite(value) ? value : 0; }
function ErrorText({ text }: { text: string }) { return <p className="text-xs font-semibold text-destructive">{text}</p>; }
