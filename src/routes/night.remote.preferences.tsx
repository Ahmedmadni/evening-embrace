import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { PreferenceCard } from "@/components/afterhours/game";
import { GameHeader } from "@/components/afterhours/nav";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { LEVEL_ORDER, PREFERENCE_ITEMS } from "@/lib/game/constants";
import type { GameLevel, PreferenceChoice } from "@/lib/game/types";
import {
  getRemotePreferencesStatus,
  submitRemotePreferences,
  type RemotePreferencesStatus,
} from "@/lib/remote/remotePreferences";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/remote/preferences")({
  head: () => ({
    meta: [{ title: "اختياراتنا — اللعب عن بعد — AFTER HOURS" }],
  }),
  component: RemotePreferencesPage,
});

const LEVEL_LABELS: Record<GameLevel, { ar: string; en: string }> = {
  romantic: { ar: "رومانسي", en: "Romantic" },
  hot: { ar: "سخن", en: "Hot" },
  after_hours: { ar: "بعد نص الليل", en: "After Hours" },
};

function RemotePreferencesPage() {
  const { lang, t } = useI18n();
  const navigate = useNavigate();
  const { user, remoteAvailable } = useAuth();
  const { couple } = useCouple();

  const [status, setStatus] = useState<RemotePreferencesStatus | null>(null);
  const [level, setLevel] = useState<GameLevel>("romantic");
  const [answers, setAnswers] = useState<Record<string, PreferenceChoice>>({});
  const [editing, setEditing] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const items = useMemo(
    () => PREFERENCE_ITEMS.filter((item) => LEVEL_ORDER[item.minLevel] <= LEVEL_ORDER[level]),
    [level],
  );

  useEffect(() => {
    if (!remoteAvailable || !user || !couple?.partnerId) {
      setLoading(false);
      return;
    }

    let active = true;
    void (async () => {
      const result = await getRemotePreferencesStatus();
      if (!active) return;
      if (result.error) setError(result.error);
      setStatus(result.status);
      if (result.status?.myLevel) setLevel(result.status.myLevel);
      setEditing(!result.status?.mySubmitted);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [remoteAvailable, user, couple?.partnerId]);

  if (!remoteAvailable || !user || !couple?.partnerId) {
    return (
      <Screen>
        <div className="pt-16">
          <EmptyState
            title={lang === "ar" ? "اربطوا حسابين الأول" : "Link both accounts first"}
            body={lang === "ar" ? "اختيارات اللعب عن بعد بتظهر بعد ربط الطرفين." : "Remote preferences are available after both partners are linked."}
            action={
              <Link to="/profile" className="text-sm font-semibold text-primary">
                {t("join_go_profile")}
              </Link>
            }
          />
        </div>
      </Screen>
    );
  }

  if (loading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{t("loading")}</p>
      </Screen>
    );
  }

  const back = () => navigate({ to: "/night/remote" });
  const answered = Object.keys(answers).length;
  const allAnswered = answered === items.length;

  if (!editing && status) {
    return (
      <Screen>
        <GameHeader
          title={lang === "ar" ? "اختياراتنا" : "Our preferences"}
          exitLabel={lang === "ar" ? "رجوع" : "Back"}
          onExit={back}
        />
        <div className="space-y-5 pt-4">
          <ScreenHeader
            title={
              status.bothSubmitted
                ? lang === "ar"
                  ? "اختياراتكم جاهزة"
                  : "Your shared preferences are ready"
                : lang === "ar"
                  ? "اختياراتك اتحفظت"
                  : "Your preferences are saved"
            }
            subtitle={
              status.bothSubmitted
                ? lang === "ar"
                  ? "بنظهر المشترك بس، من غير ما نكشف مين رفض إيه."
                  : "Only mutual choices are shown; individual rejections stay private."
                : lang === "ar"
                  ? "مستنيين الطرف التاني يخلّص اختياراته."
                  : "Waiting for your partner to finish their choices."
            }
          />

          <Panel className="space-y-3 text-center">
            {status.bothSubmitted ? (
              <>
                <p className="text-3xl font-bold text-primary">{status.mutualIds.length}</p>
                <p className="text-sm text-muted-foreground">
                  {lang === "ar" ? "اختيار مشترك للسهرة" : "mutual choices for tonight"}
                </p>
                {status.effectiveLevel ? (
                  <p className="text-xs font-semibold text-muted-foreground">
                    {lang === "ar" ? "المستوى المشترك: " : "Shared level: "}
                    {LEVEL_LABELS[status.effectiveLevel][lang]}
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {lang === "ar" ? "إجابتك خاصة ومش هتظهر للطرف التاني." : "Your raw answers stay private."}
              </p>
            )}
          </Panel>

          <div className="grid gap-3">
            <AhButton
              variant="outline"
              block
              onClick={() => {
                setAnswers({});
                setError(null);
                setEditing(true);
              }}
            >
              {lang === "ar" ? "عدّل اختياراتي" : "Edit my choices"}
            </AhButton>
            <AhButton block onClick={back}>
              {lang === "ar" ? "ارجع للعب عن بعد" : "Back to Remote Play"}
            </AhButton>
          </div>
        </div>
      </Screen>
    );
  }

  return (
    <Screen>
      <GameHeader
        title={lang === "ar" ? "اختياراتنا" : "Our preferences"}
        exitLabel={lang === "ar" ? "رجوع" : "Back"}
        onExit={back}
      />

      <div className="space-y-5 pt-4">
        <ScreenHeader
          title={lang === "ar" ? "اختار حدود السهرة" : "Choose tonight's boundaries"}
          subtitle={
            lang === "ar"
              ? "اختياراتك خاصة. اللي هيتستخدم في اللعب هو المشترك بينكم بس."
              : "Your choices are private. Only mutual choices can be used in play."
          }
        />

        <div className="grid grid-cols-3 gap-2">
          {(["romantic", "hot", "after_hours"] as GameLevel[]).map((item) => (
            <AhButton
              key={item}
              variant={level === item ? "primary" : "outline"}
              size="sm"
              onClick={() => {
                setLevel(item);
                setAnswers({});
              }}
            >
              {LEVEL_LABELS[item][lang]}
            </AhButton>
          ))}
        </div>

        <p className="text-xs font-semibold text-muted-foreground">
          {lang === "ar" ? `جاوبت ${answered} من ${items.length}` : `${answered} of ${items.length} answered`}
        </p>

        <div className="grid gap-3">
          {items.map((item) => (
            <PreferenceCard
              key={item.id}
              id={item.id}
              category={item.category}
              value={answers[item.id]}
              onChange={(value) => setAnswers((current) => ({ ...current, [item.id]: value }))}
            />
          ))}
        </div>

        {error ? <p className="text-sm font-semibold text-destructive">{error}</p> : null}

        <AhButton
          block
          disabled={!allAnswered || busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            const result = await submitRemotePreferences(level, answers);
            setBusy(false);
            if (result.error || !result.status) {
              setError(result.error ?? "remote_error");
              return;
            }
            setStatus(result.status);
            setAnswers({});
            setEditing(false);
          }}
        >
          {busy
            ? t("loading")
            : lang === "ar"
              ? "احفظ اختياراتي"
              : "Save my preferences"}
        </AhButton>
      </div>
    </Screen>
  );
}
