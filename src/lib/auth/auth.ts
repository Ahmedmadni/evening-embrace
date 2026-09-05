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
import type { Session, SupabaseClient, User } from "@supabase/supabase-js";
import { createLovableAuth } from "@lovable.dev/cloud-auth-js";
import { lovable } from "@/integrations/lovable";
import {
  configureRuntimeSupabaseClient,
  getSupabaseClient,
  isLovableCloudSupabase,
} from "@/lib/supabase/client";
import { getRemotePublicConfig } from "@/lib/supabase/publicConfig.functions";
import { useStore } from "@/lib/game/store";

export type Profile = {
  id: string;
  public_id: string | null;
  display_name: string | null;
  avatar_url: string | null;
  email: string | null;
};

type AuthState = {
  loading: boolean;
  user: User | null;
  session: Session | null;
  profile: Profile | null;
  /** false only after both browser and server public config sources are unavailable. */
  remoteAvailable: boolean;
  signInWithGoogle: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const friendlyAuthError = "حصلت مشكلة في تسجيل الدخول. جرّب تاني.";

export function AuthProvider({ children }: { children: ReactNode }) {
  const { persistenceMode } = useStore();
  const initialSupabase = useMemo(() => getSupabaseClient(), []);
  const [supabase, setSupabase] = useState<SupabaseClient | null>(initialSupabase);
  const [configLoading, setConfigLoading] = useState(!initialSupabase);
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);

  // Lovable Cloud may expose SUPABASE_* only to the server for a deployed
  // TanStack Start build. Fetch only the public URL/publishable key through a
  // server function, then initialize the same browser auth surface at runtime.
  useEffect(() => {
    if (persistenceMode !== "persistent") {
      return;
    }

    if (supabase) {
      setConfigLoading(false);
      return;
    }

    let active = true;
    setConfigLoading(true);

    void getRemotePublicConfig()
      .then((config) => {
        if (!active) return;
        if (config.url && config.publishableKey) {
          setSupabase(
            configureRuntimeSupabaseClient({
              url: config.url,
              publishableKey: config.publishableKey,
            }),
          );
        }
        setConfigLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setConfigLoading(false);
      });

    return () => {
      active = false;
    };
  }, [persistenceMode, supabase]);

  const loadProfile = useCallback(
    async (userId: string) => {
      if (!supabase) return;
      const { data } = await supabase
        .from("profiles")
        .select("id, public_id, display_name, avatar_url, email")
        .eq("id", userId)
        .maybeSingle();
      setProfile((data as Profile | null) ?? null);
    },
    [supabase],
  );

  useEffect(() => {
    if (persistenceMode !== "persistent") {
      setLoading(false);
      return;
    }

    if (!supabase) {
      if (!configLoading) setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);

    void supabase.auth.getSession().then(({ data }) => {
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
  }, [persistenceMode, supabase, configLoading, loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    if (persistenceMode !== "persistent" || !supabase) {
      return { error: friendlyAuthError };
    }

    if (isLovableCloudSupabase()) {
      try {
        const env = import.meta.env as Record<string, string | undefined>;
        const generatedBrowserConfig = Boolean(
          env["VITE_SUPABASE_URL"] && env["VITE_SUPABASE_PUBLISHABLE_KEY"],
        );

        // Keep Lovable's generated path whenever its browser config is present.
        if (generatedBrowserConfig) {
          const result = await lovable.auth.signInWithOAuth("google", {
            redirect_uri: window.location.origin,
          });
          if (result.error) return { error: friendlyAuthError };
          return { error: null };
        }

        // Runtime-configured deployments cannot use the generated helper's
        // internal VITE-only Supabase client. Broker OAuth directly and store
        // the tokens on the unified runtime client instead.
        const lovableAuth = createLovableAuth();
        const result = await lovableAuth.signInWithOAuth("google", {
          redirect_uri: window.location.origin,
        });

        if (result.redirected) return { error: null };
        if (result.error) return { error: friendlyAuthError };

        await supabase.auth.setSession(result.tokens);
        return { error: null };
      } catch {
        return { error: friendlyAuthError };
      }
    }

    // Standard Supabase fallback for non-Lovable deployments that still use
    // the legacy anon-key environment variable.
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/` },
    });
    if (error) return { error: friendlyAuthError };
    return { error: null };
  }, [persistenceMode, supabase]);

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
    remoteAvailable: persistenceMode === "persistent" && Boolean(supabase),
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
