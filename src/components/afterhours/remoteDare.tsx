import { useEffect, useMemo, useState } from "react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { DareActions, DareCard, DareResult } from "@/components/afterhours/dare";
import { GameHeader } from "@/components/afterhours/nav";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { dareText } from "@/lib/game/dares";
import { getRemotePreferencesStatus, type RemotePreferencesStatus } from "@/lib/remote/remotePreferences";
import { useRemoteSession } from "@/lib/remote/remoteSession";
import {
  acceptRemoteDare,
  cancelRemoteDareAcceptance,
  finishRemoteDare,
  getRemoteDareCard,
  parseRemoteDareState,
  redrawRemoteDare,
  startRemoteDare,
} from "@/lib/remote/games/remoteDare";
import { useI18n } from "@/lib/i18n";

export function RemoteDarePanel({
  onBack,
  onOpenPreferences,
}: {
  onBack: () => void;
  onOpenPreferences: () => void;
}) {
  const { lang, t } = useI18n();
  const { user, remoteAvailable } = useAuth();
  const { couple, partner } = useCouple();
  const { session, mySlot, refresh } = useRemoteSession();

  const [preferences, setPreferences] = useState<RemotePreferencesStatus | null>(null);
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const state = useMemo(() => parseRemoteDareState(session), [session]);
  const card = useMemo(() => getRemoteDareCard(state), [state]);
  const isTarget = Boolean(state && mySlot === state.targetSlot);

  useEffect(() => {
    if (!remoteAvailable || !user || !couple?.partnerId) {
      setLoadingPrefs(false);
      return;
    }

    let active = true;
    void (async () => {
      const result = await getRemotePreferencesStatus();
      if (!active) return;
      setPreferences(result.status);
      setError(result.error);
      setLoadingPrefs(false);
    })();

    return () => {
      active = false;
    };
  }, [remoteAvailable, user, couple?.partnerId, session?.id]);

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
        <GameHeader
          title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onBack}
        />
        <div className="pt-12">
          <EmptyState
            emoji="Flame"
            title={lang === "ar" ? "اربطوا حسابين الأول" : "Link both accounts first"}
            body={
              lang === "ar"
                ? "التحديات عن بعد بتحتاج الطرفين يكونوا مربوطين."
                : "Remote Dares require both partners to be linked."
            }
          />
        </div>
      </Screen>
    );
  }

  if (!session || loadingPrefs) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  if (!preferences?.bothSubmitted) {
    return (
      <Screen>
        <GameHeader
          title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onBack}
        />
        <div className="pt-10">
          <EmptyState
            emoji="LockKeyhole"
            title={lang === "ar" ? "اختيارات السهرة الأول" : "Set tonight's preferences first"}
            body={
              lang === "ar"
                ? "كل طرف يحدد حدوده بشكل خاص، وبعدها التحديات تستخدم المشترك بس."
                : "Each partner chooses privately; Remote Dares only use the mutual result."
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

  const dareEnabled =
    preferences.mutualIds.includes("light_dares") || preferences.mutualIds.includes("bold_dares");

  if (!dareEnabled) {
    return (
      <Screen>
        <GameHeader
          title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onBack}
        />
        <div className="pt-10">
          <EmptyState
            emoji="HeartHandshake"
            title={lang === "ar" ? "التحديات مش ضمن المشترك الليلة" : "Dares are not mutual tonight"}
            body={
              lang === "ar"
                ? "مش هنظهر أي تحدي طالما التحديات مش ضمن اختياراتكم المشتركة."
                : "No dare will be shown unless dares are part of your mutual choices."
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

  const otherGameActive =
    session.current_game !== null &&
    session.current_game !== "dare" &&
    !["completed", "passed", "cancelled"].includes(session.phase ?? "");

  if (otherGameActive) {
    return (
      <Screen>
        <GameHeader
          title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onBack}
        />
        <div className="pt-10">
          <EmptyState
            emoji="⏳"
            title={lang === "ar" ? "في لعبة شغالة دلوقتي" : "Another remote game is active"}
            body={
              lang === "ar"
                ? "كمّلوا الجولة الحالية الأول، وبعدها افتحوا التحديات."
                : "Finish the current remote round before starting Remote Dares."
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

  if (!state || !card) {
    return (
      <Screen>
        <GameHeader
          title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={onBack}
        />
        <div className="flex min-h-[55vh] flex-col items-center justify-center gap-5 text-center">
          <ScreenHeader
            title={lang === "ar" ? "جاهزين للتحدي؟" : "Ready for a dare?"}
            subtitle={
              lang === "ar"
                ? "التحدي بيتفلتر تلقائيًا حسب المستوى والاختيارات المشتركة. والرفض من غير أي عقوبة."
                : "The dare is filtered by your shared level and mutual preferences. Passing has no penalty."
            }
          />
          {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}
          <AhButton
            disabled={busy}
            onClick={() =>
              run(async () => {
                const result = await startRemoteDare(session);
                return { error: result.error };
              })
            }
          >
            {lang === "ar" ? "هات تحدي" : "Draw a dare"}
          </AhButton>
        </div>
      </Screen>
    );
  }

  const targetLabel = isTarget
    ? lang === "ar"
      ? "دورك"
      : "Your turn"
    : partner?.displayName || (lang === "ar" ? "دور الطرف التاني" : "Partner's turn");

  return (
    <Screen>
      <GameHeader
        title={lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
        exitLabel={lang === "ar" ? "رجوع" : "Back"}
        onExit={onBack}
      />

      <div className="space-y-5 pt-4">
        <DareCard
          eyebrow={targetLabel}
          prompt={dareText(card, lang)}
          category={card.category}
          intensity={card.intensity}
          points={0}
        />

        {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}

        {state.status === "revealed" && isTarget ? (
          <DareActions
            disabled={busy}
            redrawAvailable={!state.redrawUsed}
            onAccept={() => run(() => acceptRemoteDare(session, state))}
            onPass={() => run(() => finishRemoteDare(session, state, false))}
            onRedraw={() =>
              run(async () => {
                const result = await redrawRemoteDare(session, state);
                return { error: result.error };
              })
            }
          />
        ) : null}

        {state.status === "revealed" && !isTarget ? (
          <Panel className="text-center">
            <p className="text-sm text-muted-foreground">
              {lang === "ar" ? "مستنيين الطرف التاني يختار يقبل أو يعدّي." : "Waiting for your partner to accept or pass."}
            </p>
          </Panel>
        ) : null}

        {state.status === "accepted" ? (
          isTarget ? (
            <div className="grid gap-2">
              <AhButton block disabled={busy} onClick={() => run(() => finishRemoteDare(session, state, true))}>
                {lang === "ar" ? "تم التحدي" : "Dare completed"}
              </AhButton>
              <AhButton
                variant="outline"
                block
                disabled={busy}
                onClick={() => run(() => cancelRemoteDareAcceptance(session, state))}
              >
                {lang === "ar" ? "ارجع قبل التنفيذ" : "Go back before doing it"}
              </AhButton>
              <AhButton
                variant="ghost"
                block
                disabled={busy}
                onClick={() => run(() => finishRemoteDare(session, state, false))}
              >
                {lang === "ar" ? "عدّي التحدي" : "Pass"}
              </AhButton>
            </div>
          ) : (
            <Panel className="text-center">
              <p className="text-sm text-muted-foreground">
                {lang === "ar" ? "التحدي اتقبل. مستنيين الطرف اللي عليه الدور يكمّل." : "Dare accepted. Waiting for the target player to finish."}
              </p>
            </Panel>
          )
        ) : null}

        {state.status === "completed" || state.status === "passed" ? (
          <DareResult
            completed={state.status === "completed"}
            points={0}
            boardMode={false}
            onNewRound={() =>
              run(async () => {
                const result = await startRemoteDare(session);
                return { error: result.error };
              })
            }
            onBackHub={onBack}
          />
        ) : null}
      </div>
    </Screen>
  );
}
