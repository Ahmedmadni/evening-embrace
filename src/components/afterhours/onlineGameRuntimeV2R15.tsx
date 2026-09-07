import { useEffect, useRef, useState } from "react";
import {
  Check,
  DoorOpen,
  EyeOff,
  HeartHandshake,
  Images,
  Play,
  Radio,
  ScrollText,
  Sparkles,
  Timer,
} from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R14RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R14";
import { getDareById, dareText } from "@/lib/game/dares";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { INTIMACY_SYNC_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  advanceRemoteIntimacySyncV2,
  chooseRemoteIntimacySyncV2,
  endRemoteIntimacySyncV2,
  expireRemoteIntimacySyncV2,
  normalizeIntimacySyncItem,
  startRemoteIntimacySyncV2,
  useRemoteIntimacySyncV2,
  type IntimacySyncChoice,
  type IntimacySyncItem,
  type IntimacySyncRuntime,
} from "@/lib/remote/remoteIntimacySyncV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteIntimacySyncV2(
    session.currentGame === INTIMACY_SYNC_GAME_ID ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const expiryAttempt = useRef<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && locked === INTIMACY_SYNC_GAME_ID;
  const isRuntime = session.currentGame === INTIMACY_SYNC_GAME_ID;

  useEffect(() => {
    if (!isRuntime) return;
    const timer = window.setInterval(() => setClock(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, [isRuntime]);

  const phase = stringValue(api.runtime?.state["phase"]);
  const roundIndex = numberValue(api.runtime?.state["roundIndex"]);
  const deadline = dateValue(api.runtime?.state["roundDeadline"]);
  const remainingMs = deadline === null ? 0 : Math.max(0, deadline - clock);

  useEffect(() => {
    const runtime = api.runtime;
    if (!runtime || runtime.status !== "active" || phase !== "choosing" || remainingMs > 0) return;
    const key = `${runtime.sessionId}:${runtime.runtimeRevision}:${roundIndex}`;
    if (expiryAttempt.current === key) return;
    expiryAttempt.current = key;
    void expireRemoteIntimacySyncV2(runtime).then(async (result) => {
      if (result.error) expiryAttempt.current = null;
      await api.refresh();
    });
  }, [api.refresh, api.runtime, phase, remainingMs, roundIndex]);

  if (!isSelection && !isRuntime) {
    return <R14RuntimePanel session={session} lang={lang} />;
  }

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "تزامن الحميمية" : "Intimacy Sync"}</SectionTitle>
        <Panel className="space-y-4 border-primary/35 text-center">
          <Radio className="mx-auto size-9 text-primary" />
          <div>
            <p className="text-lg font-bold">
              {lang === "ar" ? "اختاروا في السر واكتشفوا مدى التزامن" : "Choose privately and discover your sync"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "خمس جولات. يظهر اختياران متوافقان مع إعداداتكما المشتركة، ولكل طرف 15 ثانية ليختار في السر. بعد القفلين يظهر الاختياران معًا."
                : "Five rounds. Two options allowed by your mutual settings appear, and each partner gets 15 seconds to choose privately. Both choices reveal together."}
            </p>
          </div>
          <p className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "Soft Pass متاح بلا عقوبة، وانتهاء الوقت يتحول إليه تلقائيًا. أي تطابق اقتراح مشترك فقط وليس موافقة مسبقة على التنفيذ."
              : "Soft Pass is always penalty-free, and timeout becomes a Soft Pass. A match is only a shared suggestion, never advance consent to execute it."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteIntimacySyncV2(session.sessionId, session.revision);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري تجهيز الجولة…" : "Preparing round…") : (lang === "ar" ? "ابدأ التزامن" : "Start sync")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && (!api.runtime || !api.assets)) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة اللعبة…" : "Syncing game…"}</Panel>;
  }
  if (!api.runtime || !api.assets) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة اللعبة…" : "Waiting for game state…"}</Panel>;
  }

  const options = itemArray(api.runtime.state["options"]);
  const lastRound = objectValue(api.runtime.state["lastRound"]);
  const matchedItems = itemArray(api.runtime.state["matchedItems"]);
  const matches = numberValue(api.runtime.state["matches"]);
  const points = numberValue(api.runtime.state["syncPoints"]);

  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true);
    setLocalError(null);
    const result = await action();
    setLocalError(result.error);
    await api.refresh();
    setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "تزامن الحميمية" : "Intimacy Sync"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {lang === "ar"
            ? `جولة ${Math.min(api.assets.roundIndex + 1, 5)} / 5`
            : `Round ${Math.min(api.assets.roundIndex + 1, 5)} / 5`}
        </span>
      </div>

      {api.runtime.status === "completed" || phase === "complete" ? (
        <CompletedSync matchedItems={matchedItems} matches={matches} points={points} lang={lang} />
      ) : phase === "revealed" && lastRound ? (
        <RevealPanel
          value={lastRound}
          busy={busy}
          lang={lang}
          onAdvance={() => run(async () => {
            const result = await advanceRemoteIntimacySyncV2(api.runtime as IntimacySyncRuntime);
            return { error: result.error };
          })}
        />
      ) : (
        <ChoiceRound
          options={options}
          myLocked={api.assets.myChoiceLocked}
          partnerLocked={api.assets.partnerChoiceLocked}
          seconds={Math.ceil(remainingMs / 1000)}
          busy={busy}
          lang={lang}
          onChoose={(choice) => run(async () => {
            const result = await chooseRemoteIntimacySyncV2(api.runtime as IntimacySyncRuntime, choice);
            return { error: result.error };
          })}
        />
      )}

      <Panel className="text-center text-[11px] leading-relaxed text-muted-foreground">
        {lang === "ar"
          ? "التطابق لا يغيّر حدود الموافقة: القبول والتغيير والتمرير الهادئ متاحة قبل استخدام أي اقتراح."
          : "A match never changes consent boundaries: Accept / Change / Soft Pass remain available before using any suggestion."}
      </Panel>

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={() => run(() => endRemoteIntimacySyncV2(api.runtime?.sessionId ?? session.sessionId, api.runtime?.sessionRevision ?? session.revision))}
      >
        <DoorOpen className="size-4" />
        {api.runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء اللعبة بدون عقوبة" : "End game without penalty")}
      </AhButton>

      {localError || api.error ? <ErrorText text={localError ?? api.error ?? ""} /> : null}
    </section>
  );
}

function ChoiceRound({
  options,
  myLocked,
  partnerLocked,
  seconds,
  busy,
  lang,
  onChoose,
}: {
  options: IntimacySyncItem[];
  myLocked: boolean;
  partnerLocked: boolean;
  seconds: number;
  busy: boolean;
  lang: Lang;
  onChoose: (choice: IntimacySyncChoice) => void;
}) {
  if (myLocked) {
    return (
      <Panel className="space-y-4 border-primary/35 text-center">
        <EyeOff className="mx-auto size-8 text-primary" />
        <p className="font-bold">{lang === "ar" ? "اختيارك اتقفل في السر" : "Your choice is privately locked"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "شريكك يعرف فقط إنك اخترت، ولا يرى اختيارك قبل ما يقفل اختياره أو ينتهي الوقت."
            : "Your partner only knows you locked a choice and cannot see it before locking or timeout."}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <StatusPill ok text={lang === "ar" ? "اختياري جاهز" : "My choice ready"} />
          <StatusPill ok={partnerLocked} text={lang === "ar" ? "اختيار الشريك" : "Partner choice"} />
        </div>
        <TimerPill seconds={seconds} lang={lang} />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="space-y-2 border-accent/30 text-center">
        <Timer className="mx-auto size-7 text-primary" />
        <p className="font-bold">{lang === "ar" ? "اختار في السر خلال 15 ثانية" : "Choose privately within 15 seconds"}</p>
        <TimerPill seconds={seconds} lang={lang} />
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.slice(0, 2).map((item, index) => (
          <button
            key={itemKey(item)}
            type="button"
            disabled={busy || seconds <= 0}
            onClick={() => onChoose(index === 0 ? "option_a" : "option_b")}
            className="rounded-2xl text-start transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            <SyncItemCard item={item} lang={lang} />
            <span className="mt-2 flex items-center justify-center gap-1 text-xs font-bold text-primary">
              <Check className="size-3.5" />
              {lang === "ar" ? "اختار ده في السر" : "Choose privately"}
            </span>
          </button>
        ))}
      </div>

      <AhButton variant="outline" block disabled={busy || seconds <= 0} onClick={() => onChoose("soft_pass")}>
        {lang === "ar" ? "Soft Pass — بدون عقوبة" : "Soft Pass — no penalty"}
      </AhButton>
    </div>
  );
}

function RevealPanel({
  value,
  busy,
  lang,
  onAdvance,
}: {
  value: JsonObject;
  busy: boolean;
  lang: Lang;
  onAdvance: () => void;
}) {
  const matched = value["matched"] === true;
  const softPassed = value["softPassed"] === true;
  const item = normalizeIntimacySyncItem(value["matchedItem"]);
  const p1 = choiceLabel(value["player1Choice"], lang);
  const p2 = choiceLabel(value["player2Choice"], lang);

  return (
    <div className="space-y-4">
      <Panel className={"space-y-3 text-center " + (matched ? "border-primary/50" : "border-border")}>
        {matched ? <Sparkles className="mx-auto size-9 text-primary" /> : <HeartHandshake className="mx-auto size-8 text-muted-foreground" />}
        <p className="text-xl font-bold">
          {matched
            ? (lang === "ar" ? "Sync Match! +20" : "Sync Match! +20")
            : softPassed
              ? (lang === "ar" ? "Soft Pass — بلا عقوبة" : "Soft Pass — no penalty")
              : (lang === "ar" ? "اختياران مختلفان" : "Different choices")}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <StatusPill ok={matched} text={`${lang === "ar" ? "الطرف الأول" : "Player 1"}: ${p1}`} />
          <StatusPill ok={matched} text={`${lang === "ar" ? "الطرف الثاني" : "Player 2"}: ${p2}`} />
        </div>
      </Panel>
      {matched && item ? <SyncItemCard item={item} lang={lang} /> : null}
      <AhButton block disabled={busy} onClick={onAdvance}>
        {lang === "ar" ? "الجولة التالية" : "Next round"}
      </AhButton>
    </div>
  );
}

function CompletedSync({
  matchedItems,
  matches,
  points,
  lang,
}: {
  matchedItems: IntimacySyncItem[];
  matches: number;
  points: number;
  lang: Lang;
}) {
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 border-primary/40 text-center">
        <Sparkles className="mx-auto size-9 text-primary" />
        <p className="text-xl font-bold">{lang === "ar" ? "اكتمل التزامن" : "Sync complete"}</p>
        <p className="text-sm font-bold text-primary">
          {lang === "ar" ? `${matches} تطابقات — ${points} نقطة` : `${matches} matches — ${points} points`}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "النتائج التالية اقتراحات مشتركة فقط وليست موافقة مسبقة على تنفيذها."
            : "The results below are shared suggestions only, never advance consent to execute them."}
        </p>
      </Panel>
      {matchedItems.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {matchedItems.map((item, index) => (
            <SyncItemCard key={`${itemKey(item)}:${index}`} item={item} lang={lang} />
          ))}
        </div>
      ) : (
        <Panel className="text-center text-sm text-muted-foreground">
          {lang === "ar" ? "لا يوجد تطابق هذه المرة، وده طبيعي وبدون أي عقوبة." : "No matches this time, which is completely fine and penalty-free."}
        </Panel>
      )}
    </div>
  );
}

function SyncItemCard({ item, lang }: { item: IntimacySyncItem; lang: Lang }) {
  if (item.kind === "position") {
    return (
      <Panel className="overflow-hidden p-2">
        <img
          src={getPositionImageUrl(Number(item.id))}
          alt={`#${item.id}`}
          className="mx-auto max-h-[42vh] w-full rounded-xl object-contain"
          loading="lazy"
        />
        <p className="mt-1 text-center text-[10px] font-bold text-muted-foreground">#{item.id}</p>
      </Panel>
    );
  }
  if (item.kind === "dare") {
    const dare = getDareById(item.id);
    return (
      <Panel className="space-y-2 text-start">
        <div className="flex items-center gap-2 text-[10px] font-bold text-primary">
          <Images className="size-3.5" />
          {lang === "ar" ? "تحدي" : "Dare"}
        </div>
        <p className="text-sm leading-relaxed">{dare ? dareText(dare, lang) : item.id}</p>
      </Panel>
    );
  }
  return (
    <Panel className="space-y-2 text-start">
      <div className="flex items-center gap-2 text-[10px] font-bold text-primary">
        <ScrollText className="size-3.5" />
        {lang === "ar" ? "حكم خاص" : "Private command"}
      </div>
      <p className="text-sm leading-relaxed">{item.text ?? (lang === "ar" ? "حكم السهرة" : "Night command")}</p>
    </Panel>
  );
}

function TimerPill({ seconds, lang }: { seconds: number; lang: Lang }) {
  return (
    <p className={"mx-auto w-fit rounded-full px-3 py-1 text-xs font-bold " + (seconds <= 5 ? "bg-destructive/10 text-destructive" : "bg-muted text-foreground")}>
      {seconds > 0
        ? (lang === "ar" ? `متبقي ${seconds} ثانية` : `${seconds}s left`)
        : (lang === "ar" ? "انتهى الوقت — تمرير هادئ" : "Time ended — Soft Pass")}
    </p>
  );
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={"rounded-xl border px-3 py-2 text-center font-semibold " + (ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground")}>
      {ok ? "✓ " : "• "}{text}
    </div>
  );
}

function ErrorText({ text }: { text: string }) {
  return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>;
}

function itemKey(item: IntimacySyncItem) {
  return `${item.kind}:${item.id}`;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function dateValue(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}

function itemArray(value: unknown): IntimacySyncItem[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeIntimacySyncItem).filter((item): item is IntimacySyncItem => item !== null);
}

function choiceLabel(value: unknown, lang: Lang) {
  if (value === "option_a") return lang === "ar" ? "الخيار الأول" : "Option A";
  if (value === "option_b") return lang === "ar" ? "الخيار الثاني" : "Option B";
  return "Soft Pass";
}
