import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AhButton, Panel, Screen, ScreenHeader } from "@/components/afterhours/base";
import { useAuth } from "@/lib/auth/auth";
import { acceptCoupleInvitation } from "@/lib/auth/couple";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/join/$code")({
  head: () => ({
    meta: [{ title: "دعوة انضمام — AFTER HOURS" }],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { t } = useI18n();
  const { code } = Route.useParams();
  const { loading, user, remoteAvailable, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  return (
    <Screen>
      <ScreenHeader eyebrow={t("app_name")} title={t("join_title")} />
      <Panel className="mt-6 space-y-4">
        {!remoteAvailable || loading ? (
          <p className="text-sm text-muted-foreground">{t("loading")}</p>
        ) : success ? (
          <div className="space-y-3">
            <p className="text-sm font-semibold">{t("join_success")}</p>
            <AhButton block onClick={() => navigate({ to: "/profile" })}>
              {t("join_go_profile")}
            </AhButton>
          </div>
        ) : !user ? (
          <div className="space-y-3">
            <p className="text-sm leading-relaxed text-muted-foreground">
              {t("join_signin_first")}
            </p>
            <AhButton block onClick={() => void signInWithGoogle()}>
              {t("auth_google_button")}
            </AhButton>
          </div>
        ) : (
          <div className="space-y-3">
            <AhButton
              block
              disabled={accepting}
              onClick={async () => {
                setAccepting(true);
                setError(null);
                const { error: acceptError } = await acceptCoupleInvitation(code);
                setAccepting(false);
                if (acceptError) {
                  setError(t("couple_error"));
                  return;
                }
                setSuccess(true);
              }}
            >
              {t("join_accept_cta")}
            </AhButton>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </div>
        )}
      </Panel>
      <div className="mt-6 text-center">
        <Link to="/" className="text-xs font-semibold text-primary">
          {t("nav_home")}
        </Link>
      </div>
    </Screen>
  );
}
