import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { RemoteDarePanel } from "@/components/afterhours/remoteDare";
import { RemotePartnerCardsPanel } from "@/components/afterhours/remotePartnerCards";
import { RemotePositionsPanel } from "@/components/afterhours/remotePositions";
import { RemotePreferencesPanel } from "@/components/afterhours/remotePreferences";
import { useAuth } from "@/lib/auth/auth";
import { useCouple } from "@/lib/auth/couple";
import { useRemoteSession } from "@/lib/remote/remoteSession";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/night/remote")({
  head: () => ({
    meta: [{ title: "اللعب عن بعد — AFTER HOURS" }],
  }),
  component: RemoteRoute,
});

function RemoteRoute() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const isNestedRemoteGame =
    pathname !== "/night/remote" && pathname.startsWith("/night/remote/");
  return isNestedRemoteGame ? <Outlet /> : <RemoteLobbyPage />;
}

function RemoteLobbyPage() {
  const { t, lang } = useI18n();
  const { user, remoteAvailable } = useAuth();
  const { couple, partner } = useCouple();
  const { loading, session, connected, isMyTurn, createOrResumeSession, cancelSession } =
    useRemoteSession();
  const [showPreferences, setShowPreferences] = useState(false);
  const [showDare, setShowDare] = useState(false);
  const [showPositions, setShowPositions] = useState(false);
  const [showPartnerCards, setShowPartnerCards] = useState(false);

  const linked = Boolean(couple?.partnerId);

  useEffect(() => {
    if (linked && !session && !loading) void createOrResumeSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linked, session, loading]);

  if (showPreferences) {
    return <RemotePreferencesPanel onBack={() => setShowPreferences(false)} />;
  }

  if (showDare) {
    return (
      <RemoteDarePanel
        onBack={() => setShowDare(false)}
        onOpenPreferences={() => {
          setShowDare(false);
          setShowPreferences(true);
        }}
      />
    );
  }

  if (showPositions) {
    return (
      <RemotePositionsPanel
        onBack={() => setShowPositions(false)}
        onOpenPreferences={() => {
          setShowPositions(false);
          setShowPreferences(true);
        }}
      />
    );
  }

  if (showPartnerCards) {
    return (
      <RemotePartnerCardsPanel
        onBack={() => setShowPartnerCards(false)}
        onOpenPreferences={() => {
          setShowPartnerCards(false);
          setShowPreferences(true);
        }}
      />
    );
  }

  if (!remoteAvailable || !user) {
    return (
      <Screen>
        <ScreenHeader eyebrow={t("app_name")} title={t("remote_lobby_title")} />
        <div className="pt-10">
          <EmptyState
            emoji="LockKeyhole"
            title={t("auth_section_title")}
            body={t("auth_signed_out_body")}
            action={
              <Link to="/profile" className="text-sm font-semibold text-primary">
                {t("join_go_profile")}
              </Link>
            }
          />
        </div>
        <BottomNavigation />
      </Screen>
    );
  }

  if (!linked) {
    return (
      <Screen>
        <ScreenHeader eyebrow={t("app_name")} title={t("remote_lobby_title")} />
        <div className="pt-10">
          <EmptyState
            emoji="MailHeart"
            title={t("couple_section_title")}
            body={t("couple_no_couple_body")}
            action={
              <Link to="/profile" className="text-sm font-semibold text-primary">
                {t("join_go_profile")}
              </Link>
            }
          />
        </div>
        <BottomNavigation />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader eyebrow={t("app_name")} title={t("remote_lobby_title")} />
      <Panel className="mt-6 space-y-4">
        {loading || !session ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-semibold">
              {partner ? t("remote_both_connected") : t("remote_waiting_partner")}
            </p>
            <p className="text-xs text-muted-foreground">
              {connected ? t("remote_status_active") : t("loading")}
            </p>
            <p className="text-sm">
              {isMyTurn ? t("remote_your_turn") : t("remote_partner_turn")}
            </p>

            {partner ? (
              <div className="grid gap-3">
                <AhButton variant="outline" block onClick={() => setShowPreferences(true)}>
                  {lang === "ar" ? "اختياراتنا وحدود السهرة" : "Our preferences & boundaries"}
                </AhButton>
                <Link
                  to="/night/remote/know-me"
                  className="inline-flex w-full items-center justify-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
                >
                  {t("remote_know_me_cta")}
                </Link>
                <AhButton variant="wine" block onClick={() => setShowDare(true)}>
                  {lang === "ar" ? "تحديات عن بعد" : "Remote Dares"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => setShowPositions(true)}>
                  {lang === "ar" ? "كروت الوضعيات عن بعد" : "Remote Position Cards"}
                </AhButton>
                <AhButton variant="outline" block onClick={() => setShowPartnerCards(true)}>
                  {lang === "ar" ? "ليلة الأحكام عن بعد" : "Remote Partner Cards"}
                </AhButton>
              </div>
            ) : null}

            <AhButton variant="danger" block onClick={() => void cancelSession()}>
              {t("remote_end_session")}
            </AhButton>
          </div>
        )}
      </Panel>
      <BottomNavigation />
    </Screen>
  );
}
