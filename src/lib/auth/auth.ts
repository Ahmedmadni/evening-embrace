import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { lovable } from "@/integrations/lovable";
import { getSupabaseClient, isLovableCloudSupabase } from "@/lib/supabase/client";

export type Profile = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
};

type AuthState = {
  loading: boolean;
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** false when Supabase env vars are absent — remote mode is unavailable, local mode is unaffected. */
  remoteAvailable: boolean;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const friendlyAuthError = "حصلت مشكلة في تسجيل الدخول. جرّب تاني.";

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [loading, setLoading] = useState(Boolean(supabase));
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  const loadProfile = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { data } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, email")
        .eq("id", userId)
        .maybeSingle();
      setProfile(data ?? null);
    },
    [supabase],
  );

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setLoading(false);
      if (data.session?.user) void loadProfile(data.session.user.id);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [supabase, loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (!supabase) return { error: friendlyAuthError };

    // Lovable Cloud brokers OAuth in preview/deployed environments. Its
    // generated helper stores the returned tokens on the same generated
    // Supabase client that AuthProvider/Couple/Remote now reuse, so there is
    // one browser auth session rather than two independent clients.
    if (isLovableCloudSupabase()) {
      try {
        const result = await lovable.auth.signInWithOAuth("google", {
          redirect_uri: window.location.origin,
        });
        if (result.error) return { error: friendlyAuthError };
        return { error: null };
      } catch {
        return { error: friendlyAuthError };
      }
    }

    // Standard Supabase fallback for non-Lovable deployments that still use
    // the legacy anon-key environment variable.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/profile` },
    });
    if (error) return { error: friendlyAuthError };
    return { error: null };
  }, [supabase]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setProfile(null);
  }, [supabase]);

  const value: AuthState = {
    loading,
    user: session?.user ?? null,
    session,
    profile,
    remoteAvailable: Boolean(supabase),
    signInWithGoogle,
    signOut,
  };

  return createElement(AuthContext.Provider, { value }, children);
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
