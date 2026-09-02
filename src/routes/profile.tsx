import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Check, Copy, Moon, Pencil, Sun } from "lucide-react";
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
import { useCouple } from "@/lib/auth/couple";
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
  const { loading: coupleLoading, couple, partner, createCouple, createInvitation } = useCouple();
  const [coupleError, setCoupleError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const { players, settings } = state;
  const privacyCopy =
    settings.language === "ar"
      ? remoteAvailable
        ? "اللعب المحلي وبياناته محفوظين على الجهاز. لو اخترتوا اللعب عن بُعد، تسجيل الدخول وربط الطرفين والجلسات البعيدة بيستخدموا الخدمة السحابية المفعّلة للتطبيق. مفيش ملفات عامة ولا لوحات صدارة."
        : "اللعب المحلي وبياناته محفوظين على الجهاز، ومفيش ملفات عامة أو لوحات صدارة."
      : remoteAvailable
        ? "Local play and its data stay on this device. If you use Remote Play, sign-in, partner linking, and remote sessions use the app’s configured cloud service. There are no public profiles or leaderboards."
        : "Local play and its data stay on this device. There are no public profiles or leaderboards.";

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

      {/* Couple linking */}
      {remoteAvailable && user ? (
        <section className="mt-6">
          <SectionTitle>{t("couple_section_title")}</SectionTitle>
          <Panel className="space-y-3">
            {coupleLoading ? (
              <p className="text-sm text-muted-foreground">{t("loading")}</p>
            ) : couple?.partnerId ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {partner?.avatarUrl ? (
                    <img
                      src={partner.avatarUrl}
                      alt=""
                      className="size-10 rounded-full object-cover"
                    />
                  ) : null}
                  <span className="text-sm font-semibold">{partner?.displayName || ""}</span>
                </div>
                <span className="text-xs font-semibold text-primary">{t("couple_connected")}</span>
              </div>
            ) : null}
            {couple?.partnerId ? (
              <Link
                to="/night/remote"
                className="inline-flex w-full items-center justify-center rounded-xl border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground"
              >
                {t("remote_entry_title")}
              </Link>
            ) : null}
            {couple?.partnerId ? null : couple?.pendingInviteCode ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("couple_invite_body")}
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded-lg bg-muted px-3 py-2 text-xs">
                    {`${typeof window !== "undefined" ? window.location.origin : ""}/join/${couple.pendingInviteCode}`}
                  </code>
                  <AhButton
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      const link = `${window.location.origin}/join/${couple.pendingInviteCode}`;
                      await navigator.clipboard.writeText(link);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    }}
                  >
                    {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
                    {copied ? t("couple_invite_copied") : t("couple_invite_copy")}
                  </AhButton>
                </div>
              </div>
            ) : couple ? (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("couple_invite_body")}
                </p>
                <AhButton
                  block
                  onClick={async () => {
                    setCoupleError(null);
                    const { error } = await createInvitation();
                    if (error) setCoupleError(t("couple_error"));
                  }}
                >
                  {t("couple_invite_generate")}
                </AhButton>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {t("couple_no_couple_body")}
                </p>
                <AhButton
                  block
                  onClick={async () => {
                    setCoupleError(null);
                    const { error } = await createCouple();
                    if (error) setCoupleError(t("couple_error"));
                  }}
                >
                  {t("couple_create_cta")}
                </AhButton>
              </div>
            )}
            {coupleError ? <p className="text-xs text-destructive">{coupleError}</p> : null}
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
          <p className="text-sm leading-relaxed text-muted-foreground">{privacyCopy}</p>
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