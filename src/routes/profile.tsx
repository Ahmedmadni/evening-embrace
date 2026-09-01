import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Moon, Pencil, Sun } from "lucide-react";
import {
  AhButton,
  ConfirmDialog,
  Panel,
  Screen,
  ScreenHeader,
  SectionTitle,
  SelectableCard,
} from "@/components/afterhours/base";
import { PlayerBadge } from "@/components/afterhours/game";
import { BottomNavigation } from "@/components/afterhours/nav";
import { Switch } from "@/components/ui/switch";
import { useStore } from "@/lib/game/store";
import { useAuth } from "@/lib/auth/auth";
import { useI18n } from "@/lib/i18n";
import type { AppSettings } from "@/lib/game/types";

export const Route = createFileRoute("/profile")({
  head: () => ({
    meta: [
      { title: "الملف والإعدادات — AFTER HOURS" },
      { name: "description", content: "إعدادات اللغة والصوت والخصوصية لتجربتكما." },
      { property: "og:title", content: "الملف والإعدادات — AFTER HOURS" },
      { property: "og:description", content: "تحكّما في اللغة والصوت والحركة والخصوصية." },
    ],
  }),
  component: ProfilePage,
});

function ProfilePage() {
  const { t } = useI18n();
  const { state, updateSettings, resetAll } = useStore();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const { loading, user, profile, remoteAvailable, signInWithGoogle, signOut } = useAuth();
  const [authError, setAuthError] = useState<string | null>(null);

  const { players, settings } = state;

  const toggle = (key: keyof AppSettings) => (
    <Switch
      checked={Boolean(settings[key])}
      onCheckedChange={(v) => updateSettings({ [key]: v })}
      aria-label={t(key)}
    />
  );

  return (
    <Screen>
      <ScreenHeader eyebrow={t("app_name")} title={t("profile_title")} />

      {/* Couple summary */}
      {players ? (
        <Panel className="mt-6 space-y-4">
          <SectionTitle
            action={
              <Link
                to="/setup"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary"
              >
                <Pencil className="size-3.5" />
                {t("edit_players")}
              </Link>
            }
          >
            {t("couple_names")}
          </SectionTitle>
          <div className="flex items-center justify-between">
            <PlayerBadge player={players.player1} size="md" />
            <PlayerBadge player={players.player2} size="md" />
          </div>
        </Panel>
      ) : null}

      {/* Language */}
      <section className="mt-6">
        <SectionTitle>{t("language")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <SelectableCard
            selected={settings.language === "ar"}
            onClick={() => updateSettings({ language: "ar" })}
          >
            <span className="font-semibold">{t("arabic")}</span>
          </SelectableCard>
          <SelectableCard
            selected={settings.language === "en"}
            onClick={() => updateSettings({ language: "en" })}
          >
            <span className="font-semibold">{t("english")}</span>
          </SelectableCard>
        </div>
      </section>

      {/* Theme */}
      <section className="mt-6">
        <SectionTitle>{t("theme")}</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          <SelectableCard
            selected={settings.theme === "light"}
            onClick={() => updateSettings({ theme: "light" })}
          >
            <span className="flex items-center gap-2 font-semibold">
              <Sun className="size-4" strokeWidth={2} />
              {t("theme_light")}
            </span>
          </SelectableCard>
          <SelectableCard
            selected={settings.theme === "dark"}
            onClick={() => updateSettings({ theme: "dark" })}
          >
            <span className="flex items-center gap-2 font-semibold">
              <Moon className="size-4" strokeWidth={2} />
              {t("theme_dark")}
            </span>
          </SelectableCard>
        </div>
      </section>

      {/* Auth / remote play */}
      {remoteAvailable ? (
        <section className="mt-6">
          <SectionTitle>{t("auth_section_title")}</SectionTitle>
          <Panel className="space-y-3">
            {loading ? (
              <p className="text-sm text-muted-foreground">{t("loading")}</p>
            ) : user ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {profile?.avatar_url ? (
                    <img
                      src={profile.avatar_url}
                      alt=""
                      className="size-10 rounded-full object-cover"
                    />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">
                      {profile?.display_name || user.email}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <AhButton variant="outline" block onClick={() => void signOut()}>
                  {t("auth_sign_out")}
                </AhButton>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("auth_signed_out_body")}
                </p>
                <AhButton
                  block
                  onClick={async () => {
                    setAuthError(null);
                    const { error } = await signInWithGoogle();
                    if (error) setAuthError(t("auth_error"));
                  }}
                >
                  {t("auth_google_button")}
                </AhButton>
                {authError ? <p className="text-xs text-destructive">{authError}</p> : null}
              </div>
            )}
          </Panel>
        </section>
      ) : null}

      {/* Toggles */}
      <section className="mt-6">
        <SectionTitle>{t("profile_title")}</SectionTitle>
        <Panel className="divide-y divide-border/60 p-0">
          {(["sound", "haptics", "animations", "hide_previews"] as const).map((key) => (
            <div key={key} className="flex items-center justify-between gap-4 px-4 py-3.5">
              <span className="text-sm font-medium">{t(key)}</span>
              {toggle(key)}
            </div>
          ))}
        </Panel>
      </section>

      {/* Privacy */}
      <section className="mt-6">
        <SectionTitle>{t("privacy")}</SectionTitle>
        <Panel>
          <p className="text-sm leading-relaxed text-muted-foreground">{t("privacy_body")}</p>
        </Panel>
      </section>

      {/* Danger zone */}
      <div className="mt-8">
        <AhButton variant="danger" block onClick={() => setConfirmReset(true)}>
          {t("reset_data")}
        </AhButton>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title={t("reset_confirm")}
        body={t("reset_body")}
        confirmLabel={t("reset_yes")}
        destructive
        onConfirm={() => {
          resetAll();
          navigate({ to: "/" });
        }}
      />

      <BottomNavigation />
    </Screen>
  );
}
