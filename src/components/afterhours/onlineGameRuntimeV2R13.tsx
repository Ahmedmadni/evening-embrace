import { useMemo, useState } from "react";
import {
  Check,
  DoorOpen,
  Eye,
  EyeOff,
  Images,
  Layers3,
  LockKeyhole,
  MessageSquareHeart,
  Play,
  ScrollText,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { AhButton, Panel, SectionTitle } from "@/components/afterhours/base";
import { OnlineGameRuntimeV2Panel as R12RuntimePanel } from "@/components/afterhours/onlineGameRuntimeV2R12";
import { getDareById, dareText, type DareCard } from "@/lib/game/dares";
import { getPositionImageUrl } from "@/lib/game/positionDeck";
import { SECRET_SEQUENCE_GAME_ID, useRemoteGameLobby } from "@/lib/remote/gameLobby";
import type { RemoteNightSessionV2 } from "@/lib/remote/nightInvitations";
import {
  eligibleSecretSequenceDares,
  endRemoteSecretSequenceV2,
  lockRemoteSecretSequencePlanV2,
  revealRemoteSecretSequenceStageV2,
  startRemoteSecretSequenceV2,
  useRemoteSecretSequenceV2,
  voteRemoteSecretSequenceStageV2,
  type SecretSequenceAssets,
  type SecretSequenceKind,
  type SecretSequencePlanItem,
  type SecretSequencePublicItem,
  type SecretSequenceRuntime,
  type SecretSequenceStageChoice,
} from "@/lib/remote/remoteSecretSequenceV2";

type Lang = "ar" | "en";
type JsonObject = Record<string, unknown>;

type Plan = [SecretSequencePlanItem | null, SecretSequencePlanItem | null, SecretSequencePlanItem | null];

export function OnlineGameRuntimeV2Panel({ session, lang }: { session: RemoteNightSessionV2; lang: Lang }) {
  const lobby = useRemoteGameLobby(session.currentGame ? null : session.sessionId, session.revision);
  const api = useRemoteSecretSequenceV2(
    session.currentGame === SECRET_SEQUENCE_GAME_ID ? session.sessionId : null,
    session.revision,
  );
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const locked = lobby.status?.lockedGame ?? null;
  const isSelection = !session.currentGame && locked === SECRET_SEQUENCE_GAME_ID;
  const isRuntime = session.currentGame === SECRET_SEQUENCE_GAME_ID;

  if (!isSelection && !isRuntime) {
    return <R12RuntimePanel session={session} lang={lang} />;
  }

  if (isSelection) {
    return (
      <section className="mt-5">
        <SectionTitle>{lang === "ar" ? "الخطة السرية" : "Secret Sequence"}</SectionTitle>
        <Panel className="space-y-4 border-primary/35 text-center">
          <LockKeyhole className="mx-auto size-9 text-primary" />
          <div>
            <p className="text-lg font-bold">
              {lang === "ar" ? "كل واحد يبني 3 مراحل في السر" : "Each of you builds three secret stages"}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              {lang === "ar"
                ? "اختاروا من أنواع المحتوى المتوافق عليها في السهرة. بعد ما الخطتين يتقفلوا، هنكشف مرحلة واحدة كل مرة. كل واحد يختار سرًا أي اقتراح يضيفه للخطة المشتركة، ومش بيتضاف أي عنصر إلا لو اختياركم اتطابق."
                : "Build from tonight's mutually allowed asset types. Once both plans are locked, one stage is revealed at a time. Each partner privately chooses which proposal should enter the shared sequence, and an item is added only when both choices match."}
            </p>
          </div>
          <p className="rounded-xl bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "أي تطابق هنا مجرد اقتراح مشترك، مش موافقة مسبقة على التنفيذ. Accept / Change / Skip يفضلوا متاحين عند أي تنفيذ لاحق."
              : "A match here is only a shared suggestion, never advance consent to execute it. Accept / Change / Skip remain available later."}
          </p>
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              const result = await startRemoteSecretSequenceV2(session.sessionId, session.revision);
              setLocalError(result.error);
              setBusy(false);
            }}
          >
            <Play className="size-4" />
            {busy ? (lang === "ar" ? "جاري تجهيز الخطط…" : "Preparing plans…") : (lang === "ar" ? "ابدأ الخطة السرية" : "Start Secret Sequence")}
          </AhButton>
          {localError || lobby.error ? <ErrorText text={localError ?? lobby.error ?? ""} /> : null}
        </Panel>
      </section>
    );
  }

  if (api.loading && (!api.runtime || !api.assets)) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "جاري مزامنة الخطة السرية…" : "Syncing Secret Sequence…"}</Panel>;
  }

  if (!api.runtime || !api.assets) {
    return <Panel className="mt-5 text-center text-sm text-muted-foreground">{lang === "ar" ? "مستنيين حالة الخطة المشتركة…" : "Waiting for shared sequence state…"}</Panel>;
  }

  return (
    <SecretSequenceRuntimePanel
      runtime={api.runtime}
      assets={api.assets}
      session={session}
      lang={lang}
      busy={busy}
      error={localError ?? api.error}
      setBusy={setBusy}
      setError={setLocalError}
      refresh={api.refresh}
    />
  );
}

function SecretSequenceRuntimePanel({
  runtime,
  assets,
  session,
  lang,
  busy,
  error,
  setBusy,
  setError,
  refresh,
}: {
  runtime: SecretSequenceRuntime;
  assets: SecretSequenceAssets;
  session: RemoteNightSessionV2;
  lang: Lang;
  busy: boolean;
  error: string | null;
  setBusy: (value: boolean) => void;
  setError: (value: string | null) => void;
  refresh: () => Promise<void>;
}) {
  const [plan, setPlan] = useState<Plan>([null, null, null]);
  const [activeSlot, setActiveSlot] = useState(0);
  const phase = stringValue(runtime.state["phase"]);
  const stageIndex = numberValue(runtime.state["stageIndex"]) ?? assets.stageIndex;
  const currentStage = objectValue(runtime.state["currentStage"]);
  const lastStage = objectValue(runtime.state["lastStage"]);
  const selectedItems = publicItemArray(runtime.state["selectedItems"]);
  const decisionLocks = objectValue(runtime.state["decisionLocks"]);
  const myVoteLocked = assets.myStageVoteLocked || decisionLocks?.[runtime.mySlot] === true;
  const partnerSlot = runtime.mySlot === "player1" ? "player2" : "player1";

  const positionChoices = useMemo(
    () => stableSample(assets.positionIds, 12, `${assets.sessionId}:positions`),
    [assets.positionIds, assets.sessionId],
  );
  const dareChoices = useMemo(
    () => stableSample(eligibleSecretSequenceDares(assets), 12, `${assets.sessionId}:dares`),
    [assets],
  );
  const commandChoices = assets.myCommands.slice(0, 12);

  const allFilled = plan.every(Boolean);
  const usedKeys = new Set(plan.filter(Boolean).map((item) => `${item?.kind}:${item?.id}`));

  const choose = (item: SecretSequencePlanItem) => {
    const next = [...plan] as Plan;
    next[activeSlot] = item;
    setPlan(next);
    const nextEmpty = next.findIndex((value, index) => index > activeSlot && value === null);
    if (nextEmpty >= 0) setActiveSlot(nextEmpty);
  };

  const run = async (action: () => Promise<{ error: string | null }>) => {
    setBusy(true);
    setError(null);
    const result = await action();
    setError(result.error);
    if (!result.error) await refresh();
    setBusy(false);
  };

  return (
    <section className="mt-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <SectionTitle>{lang === "ar" ? "الخطة السرية" : "Secret Sequence"}</SectionTitle>
        <span className="rounded-full border border-border bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
          {lang === "ar" ? `مرحلة ${Math.min(stageIndex + 1, 3)} / 3` : `Stage ${Math.min(stageIndex + 1, 3)} / 3`}
        </span>
      </div>

      {runtime.status === "completed" || phase === "complete" ? (
        <CompletedSequence selectedItems={selectedItems} lang={lang} />
      ) : phase === "planning" ? (
        <PlanningPanel
          plan={plan}
          activeSlot={activeSlot}
          setActiveSlot={setActiveSlot}
          choose={choose}
          usedKeys={usedKeys}
          positionChoices={positionChoices}
          dareChoices={dareChoices}
          commandChoices={commandChoices}
          assets={assets}
          lang={lang}
          busy={busy}
          allFilled={allFilled}
          onLock={() => run(async () => {
            const result = await lockRemoteSecretSequencePlanV2(runtime, plan.filter(Boolean) as SecretSequencePlanItem[]);
            return { error: result.error };
          })}
          onReveal={() => run(async () => {
            const result = await revealRemoteSecretSequenceStageV2(runtime);
            return { error: result.error };
          })}
        />
      ) : phase === "stage_decision" && currentStage ? (
        <StageDecisionPanel
          currentStage={currentStage}
          runtime={runtime}
          session={session}
          lang={lang}
          myVoteLocked={myVoteLocked}
          partnerVoteLocked={assets.partnerStageVoteLocked || decisionLocks?.[partnerSlot] === true}
          busy={busy}
          onVote={(choice) => run(async () => {
            const result = await voteRemoteSecretSequenceStageV2(runtime, choice);
            return { error: result.error };
          })}
        />
      ) : phase === "ready_reveal" ? (
        <ReadyRevealPanel
          lastStage={lastStage}
          selectedItems={selectedItems}
          lang={lang}
          busy={busy}
          onReveal={() => run(async () => {
            const result = await revealRemoteSecretSequenceStageV2(runtime);
            return { error: result.error };
          })}
        />
      ) : (
        <Panel className="text-center text-sm text-muted-foreground">
          {lang === "ar" ? "جاري تجهيز المرحلة التالية…" : "Preparing the next stage…"}
        </Panel>
      )}

      <AhButton
        variant="outline"
        size="sm"
        block
        disabled={busy}
        onClick={() => run(() => endRemoteSecretSequenceV2(runtime.sessionId, runtime.sessionRevision))}
      >
        <DoorOpen className="size-4" />
        {runtime.status === "completed"
          ? (lang === "ar" ? "العودة لاختيار لعبة" : "Back to game lobby")
          : (lang === "ar" ? "إنهاء الخطة بدون عقوبة" : "End sequence without penalty")}
      </AhButton>

      {error ? <ErrorText text={error} /> : null}
    </section>
  );
}

function PlanningPanel({
  plan,
  activeSlot,
  setActiveSlot,
  choose,
  usedKeys,
  positionChoices,
  dareChoices,
  commandChoices,
  assets,
  lang,
  busy,
  allFilled,
  onLock,
  onReveal,
}: {
  plan: Plan;
  activeSlot: number;
  setActiveSlot: (index: number) => void;
  choose: (item: SecretSequencePlanItem) => void;
  usedKeys: Set<string>;
  positionChoices: number[];
  dareChoices: DareCard[];
  commandChoices: SecretSequenceAssets["myCommands"];
  assets: SecretSequenceAssets;
  lang: Lang;
  busy: boolean;
  allFilled: boolean;
  onLock: () => void;
  onReveal: () => void;
}) {
  if (assets.myPlanLocked) {
    return (
      <Panel className="space-y-4 border-primary/35 text-center">
        <LockKeyhole className="mx-auto size-8 text-primary" />
        <p className="font-bold">{lang === "ar" ? "خطتك اتقفلت" : "Your plan is locked"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "محتوى خطتك لسه خاص بيك. الطرف التاني شايف بس إنك جاهز، ومفيش أي مرحلة هتظهر قبل ما خطته تتقفل هي كمان."
            : "Your plan contents are still private. Your partner only sees that you are ready, and no stage is revealed until their plan is locked too."}
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <StatusPill ok text={lang === "ar" ? "خطتي جاهزة" : "My plan ready"} />
          <StatusPill ok={assets.partnerPlanLocked} text={lang === "ar" ? "خطة الطرف التاني" : "Partner plan"} />
        </div>
        {assets.bothPlansLocked ? (
          <AhButton block disabled={busy} onClick={onReveal}>
            <Eye className="size-4" />
            {lang === "ar" ? "اكشف المرحلة الأولى" : "Reveal stage one"}
          </AhButton>
        ) : (
          <p className="text-xs font-semibold text-muted-foreground">{lang === "ar" ? "مستنيين الطرف التاني يقفل خطته…" : "Waiting for your partner to lock their plan…"}</p>
        )}
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="space-y-3">
        <div className="flex items-center gap-2">
          <EyeOff className="size-5 text-primary" />
          <div>
            <p className="text-sm font-bold">{lang === "ar" ? "ابنِ خطتك بعيد عن عين شريكك" : "Build your plan privately"}</p>
            <p className="text-[11px] text-muted-foreground">{lang === "ar" ? "اختار عنصر لكل مرحلة. نفس العنصر مينفعش يتكرر." : "Choose one item per stage. The same item cannot repeat."}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {plan.map((item, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setActiveSlot(index)}
              className={`min-h-20 rounded-xl border px-2 py-3 text-center text-xs font-bold ${activeSlot === index ? "border-primary bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}
            >
              <span className="block text-[10px] font-semibold opacity-70">{lang === "ar" ? `مرحلة ${index + 1}` : `Stage ${index + 1}`}</span>
              <span className="mt-1 block">{item ? planItemLabel(item, lang) : (lang === "ar" ? "اختار" : "Choose")}</span>
            </button>
          ))}
        </div>
      </Panel>

      {assets.allowedKinds.includes("position") ? (
        <AssetSection icon={Images} title={lang === "ar" ? "كروت الوضعيات" : "Position cards"}>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {positionChoices.map((id) => {
              const key = `position:${id}`;
              return (
                <button
                  key={id}
                  type="button"
                  disabled={busy || usedKeys.has(key)}
                  onClick={() => choose({ kind: "position", id: String(id) })}
                  className="overflow-hidden rounded-xl border border-border bg-surface text-center disabled:opacity-35"
                >
                  <img src={getPositionImageUrl(id)} alt={`#${id}`} className="aspect-[3/4] w-full object-cover" loading="lazy" />
                  <span className="block py-1 text-[10px] font-bold">#{id}</span>
                </button>
              );
            })}
          </div>
        </AssetSection>
      ) : null}

      {assets.allowedKinds.includes("dare") ? (
        <AssetSection icon={MessageSquareHeart} title={lang === "ar" ? "التحديات المتوافقة" : "Allowed dares"}>
          <div className="grid gap-2 sm:grid-cols-2">
            {dareChoices.map((dare) => {
              const key = `dare:${dare.id}`;
              return (
                <button
                  key={dare.id}
                  type="button"
                  disabled={busy || usedKeys.has(key)}
                  onClick={() => choose({ kind: "dare", id: dare.id })}
                  className="rounded-xl border border-border bg-muted px-3 py-3 text-start text-xs leading-relaxed disabled:opacity-35"
                >
                  <span className="mb-1 block text-[10px] font-bold text-primary">{dare.id} · L{dare.intensity}</span>
                  {dareText(dare, lang)}
                </button>
              );
            })}
          </div>
        </AssetSection>
      ) : null}

      {assets.allowedKinds.includes("command") ? (
        <AssetSection icon={ScrollText} title={lang === "ar" ? "أحكامك المختارة للسهرة" : "Your night commands"}>
          {commandChoices.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {commandChoices.map((command) => {
                const key = `command:${command.id}`;
                return (
                  <button
                    key={command.id}
                    type="button"
                    disabled={busy || usedKeys.has(key)}
                    onClick={() => choose({ kind: "command", id: command.id })}
                    className="rounded-xl border border-border bg-muted px-3 py-3 text-start text-xs leading-relaxed disabled:opacity-35"
                  >
                    <span className="mb-1 block text-[10px] font-bold text-primary">{lang === "ar" ? "حكم خاص" : "Private command"}</span>
                    {command.text}
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{lang === "ar" ? "مفيش أحكام مؤهلة في قائمتك، استخدم النوع التاني المتاح." : "No eligible commands in your list; use another available type."}</p>
          )}
        </AssetSection>
      ) : null}

      <AhButton block size="lg" disabled={busy || !allFilled} onClick={onLock}>
        <LockKeyhole className="size-4" />
        {lang === "ar" ? "اقفل خطتي السرية" : "Lock my secret plan"}
      </AhButton>
    </div>
  );
}

function StageDecisionPanel({
  currentStage,
  runtime,
  session,
  lang,
  myVoteLocked,
  partnerVoteLocked,
  busy,
  onVote,
}: {
  currentStage: JsonObject;
  runtime: SecretSequenceRuntime;
  session: RemoteNightSessionV2;
  lang: Lang;
  myVoteLocked: boolean;
  partnerVoteLocked: boolean;
  busy: boolean;
  onVote: (choice: SecretSequenceStageChoice) => void;
}) {
  const p1 = publicItemValue(currentStage["player1"]);
  const p2 = publicItemValue(currentStage["player2"]);
  const mine = runtime.mySlot === "player1" ? p1 : p2;
  const partner = runtime.mySlot === "player1" ? p2 : p1;

  return (
    <div className="space-y-4">
      <Panel className="space-y-3 border-accent/35 text-center">
        <Sparkles className="mx-auto size-7 text-primary" />
        <p className="font-bold">{lang === "ar" ? "اتكشفت اقتراحات المرحلة" : "Stage proposals revealed"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? "كل واحد يختار سرًا: اقتراحك، اقتراح شريكك، أو تخطي المرحلة. لو اختياراتكم اتطابقت على نفس الاقتراح، يدخل الخطة المشتركة."
            : "Privately choose your proposal, your partner's proposal, or skip. Only a matching choice adds that proposal to the shared sequence."}
        </p>
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2">
        <PublicAssetCard item={mine} label={lang === "ar" ? "اقتراحك" : "Your proposal"} lang={lang} />
        <PublicAssetCard item={partner} label={session.partnerDisplayName || (lang === "ar" ? "اقتراح شريكك" : "Partner proposal")} lang={lang} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <StatusPill ok={myVoteLocked} text={lang === "ar" ? "اختياري اتقفل" : "My vote locked"} />
        <StatusPill ok={partnerVoteLocked} text={lang === "ar" ? "اختيار شريكي" : "Partner vote"} />
      </div>

      {myVoteLocked ? (
        <Panel className="text-center text-xs font-semibold text-muted-foreground">
          {lang === "ar" ? "اختيارك مخفي. مستنيين اختيار الطرف التاني…" : "Your choice is hidden. Waiting for your partner…"}
        </Panel>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          <AhButton disabled={busy} onClick={() => onVote(runtime.mySlot)}>
            <Check className="size-4" />
            {lang === "ar" ? "أختار اقتراحي" : "Choose mine"}
          </AhButton>
          <AhButton variant="gold" disabled={busy} onClick={() => onVote(runtime.mySlot === "player1" ? "player2" : "player1")}>
            <Sparkles className="size-4" />
            {lang === "ar" ? "أختار اقتراحه" : "Choose partner's"}
          </AhButton>
          <AhButton variant="outline" disabled={busy} onClick={() => onVote("skip")}>
            {lang === "ar" ? "تخطي المرحلة" : "Skip stage"}
          </AhButton>
        </div>
      )}
    </div>
  );
}

function ReadyRevealPanel({
  lastStage,
  selectedItems,
  lang,
  busy,
  onReveal,
}: {
  lastStage: JsonObject | null;
  selectedItems: SecretSequencePublicItem[];
  lang: Lang;
  busy: boolean;
  onReveal: () => void;
}) {
  const result = stringValue(lastStage?.["result"]);
  return (
    <Panel className="space-y-4 text-center">
      <div>
        <p className="text-lg font-bold">
          {result === "matched"
            ? (lang === "ar" ? "اتفقتم على نفس الاقتراح ✨" : "You matched on the same proposal ✨")
            : result === "skipped"
              ? (lang === "ar" ? "اتفقتم على تخطي المرحلة" : "You both skipped the stage")
              : (lang === "ar" ? "اختياراتكم مختلفة — ومفيش مشكلة" : "Your choices differed — that's okay")}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          {lang === "ar" ? `الخطة المشتركة فيها ${selectedItems.length} عنصر حتى الآن.` : `The shared sequence has ${selectedItems.length} item${selectedItems.length === 1 ? "" : "s"} so far.`}
        </p>
      </div>
      <AhButton block disabled={busy} onClick={onReveal}>
        <Eye className="size-4" />
        {lang === "ar" ? "اكشف المرحلة التالية" : "Reveal next stage"}
      </AhButton>
    </Panel>
  );
}

function CompletedSequence({ selectedItems, lang }: { selectedItems: SecretSequencePublicItem[]; lang: Lang }) {
  return (
    <div className="space-y-4">
      <Panel className="space-y-3 border-primary/40 text-center">
        <Layers3 className="mx-auto size-9 text-primary" />
        <p className="text-xl font-bold">{lang === "ar" ? "اكتملت الخطة المشتركة" : "Shared sequence complete"}</p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {lang === "ar"
            ? `اتطابقت اختياراتكم على ${selectedItems.length} من 3 مراحل. العناصر دي اقتراحات مشتركة فقط، وليست موافقة مسبقة على التنفيذ.`
            : `You matched on ${selectedItems.length} of 3 stages. These are shared suggestions only, not advance consent to execute them.`}
        </p>
      </Panel>

      {selectedItems.length ? (
        <div className="grid gap-3 sm:grid-cols-3">
          {selectedItems.map((item, index) => (
            <div key={`${item.kind}:${item.id}:${index}`}>
              <p className="mb-1 text-center text-[10px] font-bold text-muted-foreground">{lang === "ar" ? `اختيار مشترك ${index + 1}` : `Shared pick ${index + 1}`}</p>
              <PublicAssetCard item={item} label="" lang={lang} />
            </div>
          ))}
        </div>
      ) : (
        <Panel className="text-center text-sm text-muted-foreground">
          {lang === "ar" ? "مفيش تطابق في المراحل الثلاث، وده طبيعي. تقدروا ترجعوا وتختاروا لعبة تانية." : "No stages matched this time, and that's completely fine. Return to the lobby and choose another game."}
        </Panel>
      )}

      <Panel className="text-center text-[11px] leading-relaxed text-muted-foreground">
        {lang === "ar" ? "لو استخدمتوا أي عنصر بعد اللعبة، يفضل Accept / Change / Skip متاحين دائمًا." : "If you use any item after the game, Accept / Change / Skip should always remain available."}
      </Panel>
    </div>
  );
}

function PublicAssetCard({ item, label, lang }: { item: SecretSequencePublicItem | null; label: string; lang: Lang }) {
  if (!item) return <Panel className="text-center text-xs text-muted-foreground">—</Panel>;
  if (item.kind === "position") {
    const id = Number(item.id);
    return (
      <Panel className="overflow-hidden p-2">
        {label ? <p className="mb-2 text-center text-xs font-bold">{label}</p> : null}
        <img src={getPositionImageUrl(id)} alt={`#${id}`} className="mx-auto max-h-[46vh] w-full rounded-xl object-contain" />
        <p className="mt-1 text-center text-[10px] font-bold text-muted-foreground">#{id}</p>
      </Panel>
    );
  }
  if (item.kind === "dare") {
    const dare = getDareById(item.id);
    return (
      <Panel className="space-y-2 text-start">
        {label ? <p className="text-center text-xs font-bold">{label}</p> : null}
        <p className="text-[10px] font-bold text-primary">{lang === "ar" ? "تحدي" : "Dare"}</p>
        <p className="text-sm leading-relaxed">{dare ? dareText(dare, lang) : item.id}</p>
      </Panel>
    );
  }
  return (
    <Panel className="space-y-2 text-start">
      {label ? <p className="text-center text-xs font-bold">{label}</p> : null}
      <p className="text-[10px] font-bold text-primary">{lang === "ar" ? "حكم خاص" : "Private command"}</p>
      <p className="text-sm leading-relaxed">{item.text ?? (lang === "ar" ? "حكم السهرة" : "Night command")}</p>
    </Panel>
  );
}

function AssetSection({ icon: Icon, title, children }: { icon: typeof Images; title: string; children: React.ReactNode }) {
  return (
    <Panel className="space-y-3">
      <div className="flex items-center gap-2">
        <Icon className="size-4 text-primary" />
        <p className="text-sm font-bold">{title}</p>
      </div>
      {children}
    </Panel>
  );
}

function StatusPill({ ok, text }: { ok: boolean; text: string }) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center font-semibold ${ok ? "border-primary/35 bg-primary/[0.07] text-primary" : "border-border bg-muted text-muted-foreground"}`}>
      {ok ? "✓ " : "• "}{text}
    </div>
  );
}

function ErrorText({ text }: { text: string }) {
  return <p className="rounded-xl border border-destructive/20 bg-destructive/[0.05] px-3 py-2 text-xs font-semibold text-destructive">{text}</p>;
}

function stringValue(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function numberValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function objectValue(value: unknown): JsonObject | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : null;
}

function publicItemValue(value: unknown): SecretSequencePublicItem | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const raw = value as Record<string, unknown>;
  const kind = raw["kind"];
  const id = raw["id"];
  if ((kind !== "position" && kind !== "dare" && kind !== "command") || (typeof id !== "string" && typeof id !== "number")) return null;
  return {
    kind,
    id: String(id),
    text: typeof raw["text"] === "string" ? raw["text"] : undefined,
    intensity: typeof raw["intensity"] === "string" ? raw["intensity"] : undefined,
  };
}

function publicItemArray(value: unknown): SecretSequencePublicItem[] {
  return Array.isArray(value) ? value.map(publicItemValue).filter((item): item is SecretSequencePublicItem => item !== null) : [];
}

function planItemLabel(item: SecretSequencePlanItem, lang: Lang) {
  if (item.kind === "position") return lang === "ar" ? `وضعية #${item.id}` : `Position #${item.id}`;
  if (item.kind === "dare") return lang === "ar" ? "تحدي" : "Dare";
  return lang === "ar" ? "حكم" : "Command";
}

function stableSample<T>(items: T[], count: number, seedText: string): T[] {
  if (items.length <= count) return items.slice();
  let seed = 2166136261;
  for (const char of seedText) {
    seed ^= char.charCodeAt(0);
    seed = Math.imul(seed, 16777619);
  }
  const copy = items.slice();
  for (let index = copy.length - 1; index > 0; index -= 1) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const swap = Math.abs(seed) % (index + 1);
    [copy[index], copy[swap]] = [copy[swap] as T, copy[index] as T];
  }
  return copy.slice(0, count);
}
