import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Check, Copy, ShieldBan, Trash2, UserPlus, UsersRound } from "lucide-react";
import { AhButton, EmptyState, Panel, Screen, ScreenHeader, SectionTitle } from "@/components/afterhours/base";
import { BottomNavigation } from "@/components/afterhours/nav";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/auth/auth";
import { useFriends, type FriendConnection } from "@/lib/auth/friends";
import { useI18n } from "@/lib/i18n";

export const Route = createFileRoute("/friends")({
  head: () => ({
    meta: [{ title: "الأصدقاء — AFTER HOURS" }],
  }),
  component: FriendsPage,
});

function FriendsPage() {
  const { lang } = useI18n();
  const { loading: authLoading, user, profile } = useAuth();
  const { items, loading, error, sendRequest, accept, reject, remove, block, unblock } =
    useFriends();
  const [publicId, setPublicId] = useState("");
  const [sending, setSending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);

  const incoming = useMemo(
    () => items.filter((item) => item.status === "pending" && item.direction === "incoming"),
    [items],
  );
  const outgoing = useMemo(
    () => items.filter((item) => item.status === "pending" && item.direction === "outgoing"),
    [items],
  );
  const friends = useMemo(() => items.filter((item) => item.status === "accepted"), [items]);
  const blocked = useMemo(
    () => items.filter((item) => item.status === "blocked" && item.blockedByMe),
    [items],
  );

  if (authLoading) {
    return (
      <Screen className="flex items-center justify-center">
        <p className="text-sm text-muted-foreground">{lang === "ar" ? "جاري التحميل…" : "Loading…"}</p>
      </Screen>
    );
  }

  if (!user) {
    return (
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "الأصدقاء" : "Friends"} />
        <div className="pt-12">
          <EmptyState
            emoji="🔒"
            title={lang === "ar" ? "سجّل دخولك الأول" : "Sign in first"}
            body={
              lang === "ar"
                ? "الأصدقاء واللعب أونلاين مرتبطين بحسابك الشخصي."
                : "Friends and online play are tied to your personal account."
            }
            action={
              <Link to="/" className="text-sm font-semibold text-primary">
                {lang === "ar" ? "العودة لتسجيل الدخول" : "Back to sign in"}
              </Link>
            }
          />
        </div>
      </Screen>
    );
  }

  const run = async (id: string, fn: () => Promise<{ error: string | null }>) => {
    setActionId(id);
    await fn();
    setActionId(null);
  };

  return (
    <>
      <Screen>
        <ScreenHeader eyebrow="AFTER HOURS" title={lang === "ar" ? "الأصدقاء" : "Friends"} />

        <Panel className="mt-6 space-y-3">
          <p className="text-xs font-semibold text-muted-foreground">
            {lang === "ar" ? "الـ ID الشخصي بتاعك" : "Your personal ID"}
          </p>
          <div className="flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-xl bg-muted px-4 py-3 text-sm font-bold tracking-wider">
              {profile?.public_id ?? "—"}
            </code>
            <AhButton
              variant="outline"
              size="sm"
              disabled={!profile?.public_id}
              onClick={async () => {
                if (!profile?.public_id) return;
                await navigator.clipboard.writeText(profile.public_id);
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              }}
            >
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
              {copied ? (lang === "ar" ? "اتنسخ" : "Copied") : lang === "ar" ? "نسخ" : "Copy"}
            </AhButton>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {lang === "ar"
              ? "ابعت الـ ID ده للشخص اللي عايز تضيفه. الـ ID الداخلي لحسابك عمره ما بيتعرض."
              : "Share this ID with someone you want to add. Your internal account UUID is never exposed."}
          </p>
        </Panel>

        <section className="mt-6">
          <SectionTitle>{lang === "ar" ? "إضافة صديق" : "Add a friend"}</SectionTitle>
          <Panel className="space-y-3">
            <Input
              value={publicId}
              onChange={(event) => setPublicId(event.target.value.toUpperCase())}
              placeholder="AH-12AB34CD"
              dir="ltr"
              className="h-12 rounded-xl font-mono uppercase tracking-wider"
            />
            <AhButton
              block
              disabled={sending || publicId.trim().length < 4}
              onClick={async () => {
                setSending(true);
                const result = await sendRequest(publicId);
                if (!result.error) setPublicId("");
                setSending(false);
              }}
            >
              <UserPlus className="size-4" />
              {sending
                ? lang === "ar"
                  ? "جاري الإرسال…"
                  : "Sending…"
                : lang === "ar"
                  ? "إرسال طلب صداقة"
                  : "Send friend request"}
            </AhButton>
            {error ? <p className="text-xs text-destructive">{error}</p> : null}
          </Panel>
        </section>

        {incoming.length > 0 ? (
          <FriendSection title={lang === "ar" ? "طلبات وصلتلك" : "Incoming requests"}>
            {incoming.map((item) => (
              <FriendRow key={item.friendshipId} item={item}>
                <div className="grid grid-cols-2 gap-2">
                  <AhButton
                    size="sm"
                    block
                    disabled={actionId === item.friendshipId}
                    onClick={() => void run(item.friendshipId, () => accept(item.friendshipId))}
                  >
                    {lang === "ar" ? "قبول" : "Accept"}
                  </AhButton>
                  <AhButton
                    variant="outline"
                    size="sm"
                    block
                    disabled={actionId === item.friendshipId}
                    onClick={() => void run(item.friendshipId, () => reject(item.friendshipId))}
                  >
                    {lang === "ar" ? "رفض" : "Decline"}
                  </AhButton>
                </div>
              </FriendRow>
            ))}
          </FriendSection>
        ) : null}

        {friends.length > 0 ? (
          <FriendSection title={lang === "ar" ? "أصدقاؤك" : "Your friends"}>
            {friends.map((item) => (
              <FriendRow key={item.friendshipId} item={item}>
                <div className="grid grid-cols-2 gap-2">
                  <AhButton
                    variant="outline"
                    size="sm"
                    block
                    disabled={actionId === item.friendshipId}
                    onClick={() => void run(item.friendshipId, () => remove(item.friendshipId))}
                  >
                    <Trash2 className="size-4" />
                    {lang === "ar" ? "إزالة" : "Remove"}
                  </AhButton>
                  <AhButton
                    variant="outline"
                    size="sm"
                    block
                    disabled={actionId === item.friendshipId}
                    onClick={() => void run(item.friendshipId, () => block(item.friendshipId))}
                  >
                    <ShieldBan className="size-4" />
                    {lang === "ar" ? "حظر" : "Block"}
                  </AhButton>
                </div>
              </FriendRow>
            ))}
          </FriendSection>
        ) : null}

        {outgoing.length > 0 ? (
          <FriendSection title={lang === "ar" ? "طلبات بعتها" : "Sent requests"}>
            {outgoing.map((item) => (
              <FriendRow key={item.friendshipId} item={item}>
                <AhButton
                  variant="outline"
                  size="sm"
                  block
                  disabled={actionId === item.friendshipId}
                  onClick={() => void run(item.friendshipId, () => remove(item.friendshipId))}
                >
                  {lang === "ar" ? "إلغاء الطلب" : "Cancel request"}
                </AhButton>
              </FriendRow>
            ))}
          </FriendSection>
        ) : null}

        {blocked.length > 0 ? (
          <FriendSection title={lang === "ar" ? "المحظورون" : "Blocked"}>
            {blocked.map((item) => (
              <FriendRow key={item.friendshipId} item={item}>
                <AhButton
                  variant="outline"
                  size="sm"
                  block
                  disabled={actionId === item.friendshipId}
                  onClick={() => void run(item.friendshipId, () => unblock(item.friendshipId))}
                >
                  {lang === "ar" ? "إلغاء الحظر" : "Unblock"}
                </AhButton>
              </FriendRow>
            ))}
          </FriendSection>
        ) : null}

        {!loading && items.length === 0 ? (
          <div className="mt-8">
            <EmptyState
              emoji="👥"
              title={lang === "ar" ? "لسه مفيش أصدقاء" : "No friends yet"}
              body={
                lang === "ar"
                  ? "ضيف شخص بالـ ID بتاعه. بعد ما يقبل، هيظهر هنا وتقدر تختاره للعب الأونلاين."
                  : "Add someone using their ID. Once they accept, they will appear here for online play."
              }
            />
          </div>
        ) : null}
      </Screen>
      <BottomNavigation />
    </>
  );
}

function FriendSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <SectionTitle>{title}</SectionTitle>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

function FriendRow({ item, children }: { item: FriendConnection; children: React.ReactNode }) {
  return (
    <Panel className="space-y-3 p-4">
      <div className="flex items-center gap-3">
        {item.avatarUrl ? (
          <img src={item.avatarUrl} alt="" className="size-11 rounded-full object-cover" />
        ) : (
          <span className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
            <UsersRound className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{item.displayName || item.publicId}</p>
          <p className="truncate font-mono text-xs text-muted-foreground" dir="ltr">
            {item.publicId}
          </p>
        </div>
      </div>
      {children}
    </Panel>
  );
}
