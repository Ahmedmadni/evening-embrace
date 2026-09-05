import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Dices, DoorOpen, Eye, LockKeyhole, Play, Trophy } from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R9RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R9";
import { useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  getRemoteLastCardVoteStatusV2,
  resolveRemoteLastCardV2,
  startRemoteLastCardV2,
  useRemoteLastCardRuntimeV2,
  voteRemoteLastCardV2,
  type LastCardRuntimeV2,
} from "@/lib/remote/remoteLastCardV2";
import type { SecretChoiceStatusV2 } from "@/lib/remote/gameFoundationV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteLastCardRuntimeV2(
    session.currentGame === "last_card_standing" ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && String(locked ?? "") === "last_card_standing";
  const isRuntime = session.currentGame === "last_card_standing";

  if (!isSelection && !isRuntime) {
    return <R9RuntimePanel session={session} lang={lang} />;
  }

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "الكارت الأخير" : "Last Card Standing"}</SectionTitle>
        <Panel className="space-y-4 border-accent/35 text-center">
          <Trophy className="mx-auto size-8 text-primary" />
          <p className="text-lg font-bold">{lang === "ar" ? "بطولة من 8 كروت" : "An 8-card tournament"}</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "في كل مواجهة تختاروا سرًا بين كارتين. الاختيارين يفضلوا مخفيين لحد ما الطرفين يقفلوا تصويتهم. لو اختلفتم، نرد السيرفر يحسم فقط أي كارت يتأهل. الكارت البطل في النهاية اقتراح مش إلزام، ويظل التغيير أو التخطي متاحًا."
              : "For every match you privately choose between two cards. Both votes stay hidden until locked. A split vote uses a server die only to decide which candidate advances. The final champion is a suggestion, never an obligation, and can still be changed or skipped."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteLastCardV2(session.sessionId, session.revision);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري تجهيز البطولة…" : "Preparing tournament…") : (lang === "ar" ? "ابدأ البطولة" : "Start tournament")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && !api.runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة البطولة…" : "Syncing tournament…"}</Panel>;
  }

  if (!api.runtime) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة البطولة المشتركة…" : "Waiting for shared tournament state…"}</Panel>;
  }

  return (
    <LastCardRuntime
      runtime={api.runtime}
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

function LastCardRuntime({
  runtime,
  lang,
  busy,
  error,
  setBusy,
  setError,
  refresh,
  endGame,
}: {
  runtime: LastCardRuntimeV2;
  lang: Lang;
  busy: boolean;
  error: string | null;
  setBusy: (value: boolean) => void;
  setError: (value: string | null) => void;
  refresh: () => Promise<void>;
  endGame: (expectedSessionRevision: number) => Promise<{ error: string | null }>;
}) {
  const match = objectValue(runtime.state["match"]);
  const choiceKey = stringValue(match?.["choiceKey"]);
  const aId = numberValue(match?.["a"]);
  const bId = numberValue(match?.["b"]);
  const champion = numberValue(runtime.state["champion"]);
  const round = numberValue(runtime.state["round"]) ?? 1;
  const lastResult = objectValue(runtime.state["lastResult"]);
  const [voteStatus, setVoteStatus] = useState<SecretChoiceStatusV2 | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    setSelected(null);
    if (!choiceKey || runtime.status === "completed") {
      setVoteStatus(null);
      return;
    }
    let active = true;
    void getRemoteLastCardVoteStatusV2(runtime.sessionId, choiceKey).then((result) => {
      if (!active) return;
      setVoteStatus(result.status);
      if (result.error) setError(result.error);
    });
    return () => { active = false; };
  }, [choiceKey, runtime.runtimeRevision, runtime.sessionId, runtime.status, setError]);

  const stageName = useMemo(() => {
    if (round === 1) return lang === "ar" ? "ربع النهائي" : "Quarter-finals";
    if (round === 2) return lang === "ar" ? "نصف النهائي" : "Semi-finals";
    return lang === "ar" ? "النهائي" : "Final";
  }, [lang, round]);

  const runVote = async () => {
    if (!selected || busy) return;
    setBusy(true);
    const result = await voteRemoteLastCardV2(runtime, selected);
    setVoteStatus(result.status);
    setError(result.error);
    if (!result.error) await refresh();
    setBusy(false);
  };

  const runResolve = async () => {
    if (busy) return;
    setBusy(true);
    const result = await resolveRemoteLastCardV2(runtime);
    setError(result.error);
    if (!result.error) await refresh();
    setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "الكارت الأخير" : "Last Card Standing"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {stageName}
        </span>
      </div>

      {lastResult ? <LastReveal result={lastResult} lang={lang} /> : null}

      {runtime.status === "completed" && champion ? (
        <Panel className="space-y-4 border-primary/45 text-center">
          <Trophy className="mx-auto size-9 text-primary" />
          <div>
            <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "بطل البطولة بينكم" : "Your couple champion"}</p>
            <p className="mt-1 text-xl font-bold">{lang === "ar" ? "الكارت الأخير" : "The Last Card"}</p>
          </div>
          <PositionCard id={champion} selected />
          <p className="rounded-xl bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "فوز الكارت لا يعني الموافقة المسبقة على تنفيذه. اعتبروه اختيار البطولة النهائي، ومع التنفيذ يظل Accept / Change / Skip متاحًا بدون عقوبة."
              : "Winning the tournament is not advance consent to execute the card. It is the final tournament choice; Accept / Change / Skip remains available without penalty."}
          </p>
        </Panel>
      ) : null}

      {runtime.status === "active" && match && aId && bId ? (
        <Panel className="space-y-4">
          <div className="text-center">
            <p className="text-sm font-bold">{lang === "ar" ? "اختار الكارت اللي تحب يتأهل" : "Choose the card you want to advance"}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {voteStatus?.myLocked
                ? (lang === "ar" ? "اختيارك اتقفل ومش هيظهر للطرف التاني قبل الكشف." : "Your vote is locked and stays hidden until reveal.")
                : (lang === "ar" ? "اختيارك سري. الطرف التاني مش هيشوفه قبل ما يقفل اختياره." : "Your vote is private. Your partner cannot see it before locking theirs.")}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {[aId, bId].map((id) => (
              <button
                key={id}
                type="button"
                disabled={busy || voteStatus?.myLocked === true}
                className={`rounded-2xl border p-2 text-start transition ${selected === id ? "border-primary bg-primary/[0.06]" : "border-border bg-card"}`}
                onClick={() => setSelected(id)}
              >
                <PositionCard id={id} selected={selected === id} />
              </button>
            ))}
          </div>

          {!voteStatus?.myLocked ? (
            <AhButton block disabled={!selected || busy} onClick={() => void runVote()}>
              <LockKeyhole className="size-4" />
              {busy ? (lang === "ar" ? "جاري التثبيت…" : "Locking…") : (lang === "ar" ? "ثبّت اختياري السري" : "Lock my private vote")}
            </AhButton>
          ) : null}

          {voteStatus?.myLocked && !voteStatus.bothLocked ? (
            <div className="rounded-xl bg-muted px-3 py-3 text-center text-xs font-semibold text-muted-foreground">
              {lang === "ar" ? "اختيارك محفوظ. مستنيين الطرف التاني…" : "Your vote is saved. Waiting for your partner…"}
            </div>
          ) : null}

          {voteStatus?.bothLocked ? (
            <AhButton block variant="gold" disabled={busy} onClick={() => void runResolve()}>
              <Eye className="size-4" />
              {busy ? (lang === "ar" ? "جاري الكشف…" : "Revealing…") : (lang === "ar" ? "اكشفوا النتيجة معًا" : "Reveal together")}
            </AhButton>
          ) : null}
        </Panel>
      ) : null}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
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
          : (lang === "ar" ? "إنهاء البطولة بدون عقوبة" : "End tournament without penalty")}
      </AhButton>

      {error ? <ErrorText text={error} /> : null}
    </section>
  );
}

function LastReveal({ result, lang }: { result: JsonObject; lang: Lang }) {
  const winner = numberValue(result["winner"]);
  const voteP1 = numberValue(result["voteP1"]);
  const voteP2 = numberValue(result["voteP2"]);
  const method = stringValue(result["method"]);
  const dieRoll = numberValue(result["dieRoll"]);
  if (!winner || !voteP1 || !voteP2) return null;

  return (
    <Panel className="space-y-2 border-accent/30 text-center">
      <CheckCircle2 className="mx-auto size-5 text-primary" />
      <p className="text-xs font-bold">
        {voteP1 === voteP2
          ? (lang === "ar" ? "اختيار متطابق — الكارت تأهل مباشرة" : "Perfect match — the card advances")
          : (lang === "ar" ? "اختيار مختلف — نرد السيرفر حسم التأهل" : "Split vote — the server die decided the qualifier")}
      </p>
      {method === "server_die" && dieRoll ? (
        <p className="flex items-center justify-center gap-1 text-[11px] text-muted-foreground"><Dices className="size-3.5" /> {lang === "ar" ? `نتيجة النرد: ${dieRoll}` : `Die result: ${dieRoll}`}</p>
      ) : null}
      <p className="text-[11px] text-muted-foreground">{lang === "ar" ? `الكارت #${winner} مستمر في البطولة` : `Card #${winner} stays in the tournament`}</p>
    </Panel>
  );
}

function PositionCard({ id, selected = false }: { id: number; selected?: boolean }) {
  return (
    <div className={`overflow-hidden rounded-xl border bg-muted ${selected ? "border-primary/60" : "border-border"}`}>
      <img
        src={`/assets/positions/${id}.webp`}
        alt={`Position card ${id}`}
        className="aspect-[4/5] w-full object-contain"
        loading="lazy"
      />
      <div className="px-2 py-1.5 text-center text-[10px] font-semibold text-muted-foreground">#{id}</div>
    </div>
  );
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function ErrorText({ text }: { text: string }) {
  return <p className="text-xs font-medium text-destructive">{text}</p>;
}
