import { Heart, Pause, Play, Repeat2, Timer } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { GameHeader } from "@/components/afterhours/nav";
import {
  POSITION_HAND_LAYOUTS,
  PositionEmptyState,
  PositionHandGrid,
  PositionImageError,
  PositionRevealCard,
} from "@/components/afterhours/positions";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { activePositionIds } from "@/lib/game/positionDeck";
import type { PositionHandLayout, PositionRating } from "@/lib/game/positionNight";
import { getRemotePreferencesStatus, type RemotePreferencesStatus } from "@/lib/remote/remotePreferences";
import { useRemoteSession } from "@/lib/remote/remoteSession";
import {
  currentRemotePositionCard,
  dealRemotePositionCandidates,
  elapsedRemotePositionMs,
  finishRemotePosition,
  parseRemotePositionState,
  pauseRemotePositionTimer,
  selectRemotePositionCard,
  startRemotePositionExecution,
  startRemotePositionNight,
  startRemotePositionTimer,
} from "@/lib/remote/games/remotePositions";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const COUNTS = [3, 5, 7, 10] as const;

const RATING_LABELS: Record<PositionRating, { ar: string; en: string }> = {
  love: { ar: "عجبتنا جدًا", en: "Loved it" },
  good: { ar: "حلوة", en: "Good" },
  okay: { ar: "عادية", en: "Okay" },
  skip: { ar: "مش بتاعتنا", en: "Not for us" },
};

export function RemotePositionsPanel({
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

  const [preferences, setPreferences] = useState<RemotePreferencesStatus | null>(null);
  const [preferencesLoading, setPreferencesLoading] = useState(true);
  const [setupLayout, setSetupLayout] = useState<PositionHandLayout>("fan");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);
  const [rating, setRating] = useState<PositionRating | null>(null);
  const [favorite, setFavorite] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [, forceTick] = useState(0);
  const dealingRef = useRef(false);

  const state = useMemo(() => parseRemotePositionState(session), [session]);
  const activeCard = state ? currentRemotePositionCard(state) : null;
  const hasCards = activePositionIds().length > 0;
  const isMySelectionTurn = Boolean(state && mySlot === state.turn);

  useEffect(() => {
    if (!remoteAvailable || !user || !couple?.partnerId || !session) {
      setPreferencesLoading(false);
      return;
    }

    let active = true;
    setPreferencesLoading(true);
    void (async () => {
      const result = await getRemotePreferencesStatus();
      if (!active) return;
      setPreferences(result.status);
      setError(result.error);
      setPreferencesLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [remoteAvailable, user, couple?.partnerId, session?.id]);

  // The next player deals their own server-selected face-down offer. Only ids
  // are exchanged here; no position image is requested before execution.
  useEffect(() => {
    if (
      !session ||
      !state ||
      state.status !== "choosing" ||
      state.candidateIds.length > 0 ||
      !isMySelectionTurn ||
      dealingRef.current
    ) {
      return;
    }

    dealingRef.current = true;
    void (async () => {
      const result = await dealRemotePositionCandidates(session, state);
      if (result.error) setError(result.error);
      await refresh();
      dealingRef.current = false;
    })();
  }, [session, state, isMySelectionTurn, refresh]);

  useEffect(() => {
    setRating(null);
    setFavorite(false);
    setRepeat(false);
    setImageError(false);
  }, [state?.executionIndex, state?.nightId]);

  useEffect(() => {
    if (!state?.timer.runningSince) return;
    const id = window.setInterval(() => forceTick((value) => value + 1), 250);
    return () => window.clearInterval(id);
  }, [state?.timer.runningSince]);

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
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="pt-12">
          <EmptyState
            emoji="🃏"
            title={lang === "ar" ? "اربطوا حسابين الأول" : "Link both accounts first"}
            body={
              lang === "ar"
                ? "كروت الوضعيات عن بعد بتحتاج الطرفين يكونوا مربوطين."
                : "Remote Position Cards require both partners to be linked."
            }
          />
        </div>
      </Screen>
    );
  }

  if (!session || preferencesLoading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!preferences?.bothSubmitted) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="pt-10">
          <EmptyState
            emoji="LockKeyhole"
            title={lang === "ar" ? "اختيارات السهرة الأول" : "Set tonight's preferences first"}
            body={
              lang === "ar"
                ? "كل طرف يحفظ اختياراته بشكل خاص الأول."
                : "Both partners need to save their private preferences first."
            }
            action={
              <AhButton onClick={onOpenPreferences}>
                {lang === "ar" ? "افتح اختياراتنا" : "Open preferences"}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!preferences.mutualIds.includes("private_rewards")) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="pt-10">
          <EmptyState
            emoji="HeartHandshake"
            title={lang === "ar" ? "كروت الوضعيات مش ضمن المشترك الليلة" : "Position Cards are not mutual tonight"}
            body={
              lang === "ar"
                ? "مش هنظهر أي كارت طالما النوع ده مش ضمن اختياراتكم المشتركة."
                : "No position card is shown unless private rewards are mutual tonight."
            }
            action={
              <AhButton variant="outline" onClick={onOpenPreferences}>
                {lang === "ar" ? "راجع اختياراتنا" : "Review preferences"}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!hasCards) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="pt-8">
          <PositionEmptyState />
        </div>
      </Screen>
    );
  }

  const otherGameActive =
    session.current_game !== null &&
    session.current_game !== "positions" &&
    !["completed", "passed", "cancelled"].includes(session.phase ?? "");

  if (!state && otherGameActive) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="pt-10">
          <EmptyState
            emoji="⏳"
            title={lang === "ar" ? "في لعبة شغالة دلوقتي" : "Another remote game is active"}
            body={
              lang === "ar"
                ? "كمّلوا الجولة الحالية الأول، وبعدها افتحوا كروت الوضعيات."
                : "Finish the current remote round before starting Position Cards."
            }
            action={
              <AhButton variant="outline" onClick={onBack}>
                {lang === "ar" ? "ارجع للعب عن بعد" : "Back to Remote Play"}
              </AhButton>
            }
          />
        </div>
      </Screen>
    );
  }

  if (!state) {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="space-y-5 py-8 text-center">
          <ScreenHeader
            title={lang === "ar" ? "هنختار كام كارت؟" : "How many cards tonight?"}
            subtitle={
              lang === "ar"
                ? "كل واحد يختار بالتبادل. أي كارت يظهر في الاختيارات مش هيتكرر في نفس الليلة، والصورة مش بتتحمل غير وقت التنفيذ."
                : "Pick alternately. Any offered card stays out for the rest of this night, and images load only during execution."
            }
          />

          <LayoutPicker value={setupLayout} onChange={setSetupLayout} lang={lang} />

          <div className="grid grid-cols-2 gap-3">
            {COUNTS.map((count) => (
              <AhButton
                key={count}
                variant="outline"
                size="lg"
                disabled={busy}
                onClick={() =>
                  run(() => startRemotePositionNight(session, count, setupLayout))
                }
              >
                {lang === "ar" ? `${count} كروت` : `${count} cards`}
              </AhButton>
            ))}
          </div>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "choosing") {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="space-y-4 pt-4">
          <ScreenHeader
            title={
              isMySelectionTurn
                ? lang === "ar"
                  ? "دورك تختار"
                  : "Your pick"
                : lang === "ar"
                  ? "دور الطرف التاني"
                  : "Partner's pick"
            }
            subtitle={
              lang === "ar"
                ? `اخترتوا ${state.selectedIds.length} من ${state.targetCount}`
                : `${state.selectedIds.length} of ${state.targetCount} selected`
            }
          />

          {state.candidateIds.length > 0 ? (
            <PositionHandGrid
              key={`${state.nightId}-${state.turn}-${state.candidateIds.join("-")}`}
              count={state.candidateIds.length}
              disabled={busy || !isMySelectionTurn}
              layout={state.layout}
              onSelect={(index) => {
                const id = state.candidateIds[index];
                if (id === undefined) return;
                void run(() => selectRemotePositionCard(session, state, id));
              }}
            />
          ) : (
            <Panel className="text-center">
              <p className="text-sm text-muted-foreground">
                {isMySelectionTurn
                  ? lang === "ar"
                    ? "بجهزلك مجموعة جديدة…"
                    : "Preparing a fresh hand…"
                  : lang === "ar"
                    ? "مستنيين الطرف التاني…"
                    : "Waiting for your partner…"}
              </p>
            </Panel>
          )}

          <SelectedBackTray count={state.selectedIds.length} target={state.targetCount} lang={lang} />
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "ready") {
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="space-y-5 py-8 text-center">
          <ScreenHeader
            title={lang === "ar" ? "كروت الليلة جاهزة" : "Tonight's cards are ready"}
            subtitle={
              lang === "ar"
                ? `اخترتوا ${state.selectedIds.length} كارت. الصور هتظهر واحدة واحدة بعد ما تبدأوا.`
                : `${state.selectedIds.length} cards selected. Images reveal one at a time after you start.`
            }
          />
          <SelectedBackTray count={state.selectedIds.length} target={state.targetCount} lang={lang} />
          <AhButton
            block
            size="lg"
            disabled={busy}
            onClick={() => run(() => startRemotePositionExecution(session, state))}
          >
            {lang === "ar" ? "يلا نبدأ" : "Start execution"}
          </AhButton>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "executing" && activeCard) {
    const elapsed = elapsedRemotePositionMs(state);
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="space-y-4 pt-4">
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">
              {lang === "ar"
                ? `الكارت ${state.executionIndex + 1} من ${state.selectedIds.length}`
                : `Card ${state.executionIndex + 1} of ${state.selectedIds.length}`}
            </p>
          </Panel>

          {imageError ? (
            <PositionImageError onRetry={() => setImageError(false)} />
          ) : (
            <PositionRevealCard card={activeCard} onError={() => setImageError(true)} />
          )}

          <Panel className="space-y-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <Timer className="size-5 text-coral" />
              <span className="text-3xl font-black tabular-nums">{formatDuration(elapsed)}</span>
            </div>

            {state.timer.runningSince ? (
              <AhButton
                variant="outline"
                block
                disabled={busy}
                onClick={() => run(() => pauseRemotePositionTimer(session, state))}
              >
                <Pause className="size-4" />
                {lang === "ar" ? "وقف المؤقت" : "Pause timer"}
              </AhButton>
            ) : (
              <AhButton
                block
                disabled={busy}
                onClick={() => run(() => startRemotePositionTimer(session, state))}
              >
                <Play className="size-4" />
                {state.timer.accumulatedMs > 0
                  ? lang === "ar"
                    ? "كمّل المؤقت"
                    : "Resume timer"
                  : lang === "ar"
                    ? "ابدأ المؤقت"
                    : "Start timer"}
              </AhButton>
            )}

            <div className="border-t border-border pt-4">
              <p className="mb-3 text-sm font-bold">
                {lang === "ar" ? "كانت عاملة إيه؟" : "How was it?"}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(["love", "good", "okay", "skip"] as PositionRating[]).map((value) => (
                  <FeedbackChoice
                    key={value}
                    label={RATING_LABELS[value][lang]}
                    selected={rating === value}
                    onClick={() => setRating(value)}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <FeedbackToggle
                active={favorite}
                icon={<Heart className="size-4" />}
                label={lang === "ar" ? "من المفضلة" : "Favorite"}
                onClick={() => setFavorite((value) => !value)}
              />
              <FeedbackToggle
                active={repeat}
                icon={<Repeat2 className="size-4" />}
                label={lang === "ar" ? "نكررها" : "Repeat"}
                onClick={() => setRepeat((value) => !value)}
              />
            </div>

            <AhButton
              block
              size="lg"
              disabled={!rating || busy}
              onClick={() => {
                if (!rating) return;
                void run(() => finishRemotePosition(session, state, rating, { favorite, repeat }));
              }}
            >
              {state.executionIndex + 1 >= state.selectedIds.length
                ? lang === "ar"
                  ? "احفظ وخلّص الليلة"
                  : "Save & finish"
                : lang === "ar"
                  ? "احفظ وهات اللي بعده"
                  : "Save & next"}
            </AhButton>
          </Panel>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  if (state.status === "completed") {
    const totalMs = state.executions.reduce((sum, item) => sum + item.durationMs, 0);
    return (
      <Screen>
        <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
        <div className="space-y-5 py-6">
          <ScreenHeader
            title={lang === "ar" ? "ليلة الوضعيات خلصت" : "Position Night complete"}
            subtitle={
              lang === "ar"
                ? `${state.executions.length} كارت • ${formatDuration(totalMs)}`
                : `${state.executions.length} cards • ${formatDuration(totalMs)}`
            }
          />

          <div className="grid gap-2">
            {state.executions.map((item, index) => (
              <Panel key={`${item.positionId}-${item.completedAt}`} className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold">
                    {lang === "ar" ? `الكارت ${index + 1}` : `Card ${index + 1}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {RATING_LABELS[item.rating][lang]} • {formatDuration(item.durationMs)}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {item.favorite ? <Heart className="size-4" /> : null}
                  {item.repeat ? <Repeat2 className="size-4" /> : null}
                </div>
              </Panel>
            ))}
          </div>

          <AhButton
            block
            onClick={() =>
              run(() => startRemotePositionNight(session, 3, setupLayout))
            }
          >
            {lang === "ar" ? "ليلة جديدة" : "New Position Night"}
          </AhButton>
          <AhButton variant="outline" block onClick={onBack}>
            {lang === "ar" ? "ارجع للعب عن بعد" : "Back to Remote Play"}
          </AhButton>
          {error ? <ErrorText text={error} /> : null}
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <GameHeader title={title(lang)} exitLabel={backLabel(lang)} onExit={onBack} />
      <Panel className="mt-10 text-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Panel>
    </Screen>
  );
}

function LayoutPicker({
  value,
  onChange,
  lang,
}: {
  value: PositionHandLayout;
  onChange: (value: PositionHandLayout) => void;
  lang: "ar" | "en";
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {POSITION_HAND_LAYOUTS.map((item) => (
        <button
          key={item.value}
          type="button"
          aria-pressed={value === item.value}
          onClick={() => onChange(item.value)}
          className={cn(
            "min-h-11 rounded-xl border px-2 text-xs font-bold transition-colors",
            value === item.value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground",
          )}
        >
          {lang === "ar"
            ? item.label
            : item.value === "fan"
              ? "Fan"
              : item.value === "grid"
                ? "Grid"
                : item.value === "row"
                  ? "Row"
                  : "Stack"}
        </button>
      ))}
    </div>
  );
}

function SelectedBackTray({ count, target, lang }: { count: number; target: number; lang: "ar" | "en" }) {
  return (
    <Panel className="space-y-3">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>{lang === "ar" ? "المختار" : "Selected"}</span>
        <span className="tabular-nums">{count}/{target}</span>
      </div>
      <div className="flex min-h-14 items-center gap-2 overflow-x-auto">
        {Array.from({ length: count }, (_, index) => (
          <div
            key={index}
            aria-label={lang === "ar" ? `كارت مختار ${index + 1}` : `Selected card ${index + 1}`}
            className="flex h-12 w-9 shrink-0 items-center justify-center rounded-lg border border-coral/45 bg-plum text-[10px] font-bold text-coral"
          >
            {index + 1}
          </div>
        ))}
        {count === 0 ? (
          <p className="text-xs text-muted-foreground">
            {lang === "ar" ? "لسه مفيش كروت مختارة" : "No cards selected yet"}
          </p>
        ) : null}
      </div>
    </Panel>
  );
}

function FeedbackChoice({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-xl border px-3 text-sm font-bold transition-colors",
        selected
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-foreground",
      )}
    >
      {label}
    </button>
  );
}

function FeedbackToggle({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "flex min-h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold transition-colors",
        active ? "border-coral bg-coral/10 text-coral-strong" : "border-border bg-card text-foreground",
      )}
    >
      {icon}
      {label}
    </button>
  );
}

function ErrorText({ text }: { text: string }) {
  return <p className="text-sm font-semibold text-destructive">{text}</p>;
}

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function title(lang: "ar" | "en") {
  return lang === "ar" ? "كروت الوضعيات عن بعد" : "Remote Position Cards";
}

function backLabel(lang: "ar" | "en") {
  return lang === "ar" ? "رجوع" : "Back";
}
