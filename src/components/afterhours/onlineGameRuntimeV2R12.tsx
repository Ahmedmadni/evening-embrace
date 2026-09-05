import { useMemo, useState } from "react";
import { Banknote, DoorOpen, Flame, Heart, Play, Shield, Swords, Trophy } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { Dice3D } from "@/components/afterhours/dice3d";
import { OnlineGameRuntimeV2Panel as R11RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R11";
import { useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  bankRemoteDiceDuelV2,
  rollRemoteDiceDuelV2,
  startRemoteDiceDuelV2,
  useRemoteDiceDuelRuntimeV2,
  type DiceDuelRuntimeV2,
} from "@/lib/remote/remoteDiceDuelV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;
type TargetScore = 20 | 30 | 40;

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteDiceDuelRuntimeV2(
    session.currentGame === "dice_duel" ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [targetScore, setTargetScore] = useState<TargetScore>(30);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && String(locked ?? "") === "dice_duel";
  const isRuntime = session.currentGame === "dice_duel";

  if (!isSelection && !isRuntime) {
    return <R11RuntimePanel session={session} lang={lang} />;
  }

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "مبارزة النرد" : "Dice Duel"}</SectionTitle>
        <Panel className="space-y-4 border-accent/35">
          <div className="text-center">
            <Swords className="mx-auto size-8 text-primary" />
            <p className="mt-2 text-lg font-bold">{lang === "ar" ? "ارمِ… خاطر… أو ثبّت نقاطك" : "Roll, risk it, or bank your points"}</p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "كل رمية آمنة تزود رصيد الجولة، لكن مستوى الخطر بيعلى كل ما تكمّل. رقم 5 يقدر يسحب نقطتين من رصيد المنافس، ورقم 6 يمنح درعًا ويحسَب 8 نقاط. أول واحد يثبت الهدف يفوز."
                : "Every safe roll grows your turn pot, but the hazard rises as you keep pushing. A 5 can pull up to two points from the opponent, while a 6 grants a shield and counts as eight. First to bank the target wins."}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {([20, 30, 40] as TargetScore[]).map((score) => (
              <button
                key={score}
                type="button"
                disabled={busy}
                onClick={() => setTargetScore(score)}
                className={`rounded-xl border px-2 py-3 text-center text-xs font-bold transition ${targetScore === score ? "border-primary bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}
              >
                {score}
                <span className="mt-1 block text-[10px] font-medium">
                  {score === 20
                    ? (lang === "ar" ? "سريعة" : "Quick")
                    : score === 30
                      ? (lang === "ar" ? "كلاسيك" : "Classic")
                      : (lang === "ar" ? "طويلة" : "Long")}
                </span>
              </button>
            ))}
          </div>

          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteDiceDuelV2(session.sessionId, session.revision, targetScore);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري تجهيز المبارزة…" : "Preparing duel…") : (lang === "ar" ? "ابدأ المبارزة" : "Start Dice Duel")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && !api.runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة مبارزة النرد…" : "Syncing Dice Duel…"}</Panel>;
  }

  if (!api.runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة المبارزة المشتركة…" : "Waiting for shared duel state…"}</Panel>;
  }

  return (
    <DiceDuelRuntime
      runtime={api.runtime}
      session={session}
      lang={lang}
      busy={busy}
      error={localError ?? api.error}
      setBusy={setBusy}
      setError={setLocalError}
      refresh={api.refresh}
      endGame={api.endGame}
    />
  );
}

function DiceDuelRuntime({
  runtime,
  session,
  lang,
  busy,
  error,
  setBusy,
  setError,
  refresh,
  endGame,
}: {
  runtime: DiceDuelRuntimeV2;
  session: RemoteNightSessionV2;
  lang: Lang;
  busy: boolean;
  error: string | null;
  setBusy: (value: boolean) => void;
  setError: (value: string | null) => void;
  refresh: () => Promise<void>;
  endGame: (expectedSessionRevision: number) => Promise<{ error: string | null }>;
}) {
  const state = runtime.state;
  const myTurn = runtime.currentTurn === runtime.mySlot;
  const target = numberValue(state["targetScore"]) ?? 30;
  const scoreP1 = numberValue(state["bankedP1"]) ?? 0;
  const scoreP2 = numberValue(state["bankedP2"]) ?? 0;
  const myScore = runtime.mySlot === "player1" ? scoreP1 : scoreP2;
  const partnerScore = runtime.mySlot === "player1" ? scoreP2 : scoreP1;
  const pot = numberValue(state["currentPot"]) ?? 0;
  const risk = numberValue(state["riskLevel"]) ?? 0;
  const nextHazard = Math.min(3, 1 + Math.floor(risk / 3));
  const phase = stringValue(state["phase"]);
  const lastRoll = numberValue(state["lastRoll"]);
  const lastEvent = objectValue(state["lastEvent"]);
  const outcome = objectValue(state["outcome"]);
  const myShield = booleanValue(state[runtime.mySlot === "player1" ? "shieldP1" : "shieldP2"]);
  const partnerShield = booleanValue(state[runtime.mySlot === "player1" ? "shieldP2" : "shieldP1"]);
  const [rolling, setRolling] = useState(false);
  const [animatedRoll, setAnimatedRoll] = useState<number | null>(null);

  const winnerSlot = stringValue(outcome?.["winnerSlot"]);
  const winnerText = useMemo(() => {
    if (!winnerSlot) return "";
    if (winnerSlot === runtime.mySlot) return lang === "ar" ? "أنت كسبت المبارزة" : "You won the duel";
    return lang === "ar"
      ? `${session.partnerDisplayName || "الطرف التاني"} كسب المبارزة`
      : `${session.partnerDisplayName || "Your partner"} won the duel`;
  }, [lang, runtime.mySlot, session.partnerDisplayName, winnerSlot]);

  const runRoll = async () => {
    if (!myTurn || busy || rolling || runtime.status !== "active") return;
    setBusy(true);
    setRolling(true);
    setError(null);
    const result = await rollRemoteDiceDuelV2(runtime);
    const serverRoll = numberValue(result.runtime?.state["lastRoll"]);
    if (serverRoll) setAnimatedRoll(serverRoll);
    setError(result.error);
    if (!result.error) {
      await wait(1100);
      await refresh();
    }
    setRolling(false);
    setBusy(false);
  };

  const runBank = async () => {
    if (!myTurn || busy || phase !== "decision" || pot <= 0) return;
    setBusy(true);
    const result = await bankRemoteDiceDuelV2(runtime);
    setError(result.error);
    if (!result.error) await refresh();
    setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "مبارزة النرد" : "Dice Duel"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {lang === "ar" ? `الهدف ${target}` : `Target ${target}`}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <ScoreCard
          title={lang === "ar" ? "أنت" : "You"}
          score={myScore}
          shield={myShield}
          active={runtime.status === "active" && myTurn}
          lang={lang}
        />
        <ScoreCard
          title={session.partnerDisplayName || (lang === "ar" ? "الطرف التاني" : "Partner")}
          score={partnerScore}
          shield={partnerShield}
          active={runtime.status === "active" && !myTurn}
          lang={lang}
        />
      </div>

      {lastEvent ? <EventCard event={lastEvent} mySlot={runtime.mySlot} lang={lang} /> : null}

      {runtime.status === "completed" ? (
        <Panel className="space-y-3 border-primary/45 text-center">
          <Trophy className="mx-auto size-9 text-primary" />
          <p className="text-xl font-bold">{winnerText}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? `النتيجة النهائية: ${myScore} ليك و${partnerScore} للطرف التاني. نتيجة الفوز محفوظة في Outcome المشترك وجاهزة لنظام مكافأة الفائز.`
              : `Final score: ${myScore} for you and ${partnerScore} for your partner. The competitive outcome is stored and ready for the winner-reward flow.`}
          </p>
        </Panel>
      ) : (
        <Panel className="space-y-4 text-center">
          <div className="grid grid-cols-2 gap-2">
            <Metric icon={Heart} label={lang === "ar" ? "رصيد الجولة" : "Turn pot"} value={pot} />
            <Metric icon={Flame} label={lang === "ar" ? "مستوى الخطر" : "Risk level"} value={risk} />
          </div>

          <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {myTurn
              ? (lang === "ar"
                  ? `دورك. الأرقام من 1 إلى ${nextHazard} خطر في الرمية الجاية. تقدر ترمي أو تثبت رصيد الجولة الحالي.`
                  : `Your turn. Rolls from 1 to ${nextHazard} are hazardous next. Roll again or bank the current pot.`)
              : (lang === "ar" ? "الدور للطرف التاني. النتيجة هتتزامن عندكم تلقائيًا." : "Your partner is playing. The result will sync automatically.")}
          </p>

          <div className="flex justify-center py-2">
            <Dice3D
              value={animatedRoll ?? lastRoll}
              rolling={rolling}
              disabled={!myTurn || busy || runtime.status !== "active"}
              onRoll={() => void runRoll()}
              label={lang === "ar" ? "ارمِ نرد مبارزة النرد" : "Roll the Dice Duel die"}
            />
          </div>

          {myTurn && phase === "decision" && pot > 0 ? (
            <div className="grid grid-cols-2 gap-2">
              <AhButton variant="gold" disabled={busy || rolling} onClick={() => void runBank()}>
                <Banknote className="size-4" />
                {lang === "ar" ? `ثبّت ${pot}` : `Bank ${pot}`}
              </AhButton>
              <AhButton disabled={busy || rolling} onClick={() => void runRoll()}>
                <Flame className="size-4" />
                {lang === "ar" ? "خاطر وارمِ تاني" : "Risk another roll"}
              </AhButton>
            </div>
          ) : null}
        </Panel>
      )}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy || rolling}
        onClick={async () => {
          setBusy(true);
          const result = await endGame(runtime.sessionRevision);
          setError(result.error);
          setBusy(false);
        }}
      >
        <DoorOpen className="size-4" />
        {runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء المبارزة بدون عقوبة" : "End duel without penalty")}
      </AhButton>

      {error ? <ErrorText text={error} /> : null}
    </section>
  );
}

function ScoreCard({ title, score, shield, active, lang }: { title: string; score: number; shield: boolean; active: boolean; lang: Lang }) {
  return (
    <Panel className={`space-y-2 p-4 text-center ${active ? "border-primary/50 bg-primary/[0.05]" : ""}`}>
      <p className="truncate text-xs font-semibold text-muted-foreground">{title}</p>
      <p className="text-3xl font-black text-primary">{score}</p>
      <p className="flex items-center justify-center gap-1 text-[10px] font-semibold text-muted-foreground">
        <Shield className={`size-3.5 ${shield ? "text-primary" : "opacity-35"}`} />
        {shield ? (lang === "ar" ? "درع جاهز" : "Shield ready") : (lang === "ar" ? "بدون درع" : "No shield")}
      </p>
    </Panel>
  );
}

function Metric({ icon: Icon, label, value }: { icon: typeof Heart; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-border bg-muted px-3 py-3">
      <Icon className="mx-auto size-4 text-primary" />
      <p className="mt-1 text-[10px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-xl font-black">{value}</p>
    </div>
  );
}

function EventCard({ event, mySlot, lang }: { event: JsonObject; mySlot: string; lang: Lang }) {
  const type = stringValue(event["type"]);
  const slot = stringValue(event["slot"]);
  const roll = numberValue(event["roll"]);
  const stolen = numberValue(event["stolen"]) ?? 0;
  const banked = numberValue(event["banked"]) ?? 0;
  const isMe = slot === mySlot;

  const text = (() => {
    if (type === "bust") return lang === "ar" ? `${isMe ? "أنت" : "الطرف التاني"} خسر رصيد الجولة غير المثبت.` : `${isMe ? "You" : "Your partner"} busted the unbanked turn pot.`;
    if (type === "shield_saved") return lang === "ar" ? "الدرع صدّ رمية الخطر وحافظ على رصيد الجولة." : "The shield blocked the hazard and preserved the turn pot.";
    if (type === "shield_gained") return lang === "ar" ? "رمية 6: 8 نقاط للجولة + درع حماية." : "Rolled 6: eight turn points plus a shield.";
    if (type === "attack") return lang === "ar" ? `رمية 5: هجوم، تم سحب ${stolen} من رصيد المنافس وإضافتها للجولة.` : `Rolled 5: attack moved ${stolen} banked points into the turn pot.`;
    if (type === "bank") return lang === "ar" ? `تم تثبيت ${banked} نقطة بأمان.` : `${banked} points were banked safely.`;
    if (type === "points") return lang === "ar" ? `رمية آمنة${roll ? `: ${roll}` : ""}.` : `Safe roll${roll ? `: ${roll}` : ""}.`;
    return lang === "ar" ? "تم تحديث الجولة." : "Round updated.";
  })();

  return <Panel className="border-accent/25 p-3 text-center text-xs font-semibold text-muted-foreground">{text}</Panel>;
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}
function stringValue(value: unknown): string | null { return typeof value === "string" ? value : null; }
function numberValue(value: unknown): number | null { return typeof value === "number" && Number.isFinite(value) ? value : null; }
function booleanValue(value: unknown): boolean { return value === true; }
function ErrorText({ text }: { text: string }) { return <p className="text-xs font-semibold text-destructive">{text}</p>; }
