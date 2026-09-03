import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase as lovableCloudSupabase } from "@/integrations/supabase/client";

/**
 * Single Supabase client entry point for the app.
 *
 * Lovable Cloud owns the browser auth storage in preview/deployed Cloud
 * environments, so every existing auth/couple/remote module must reuse its
 * generated client there. Outside Lovable Cloud we preserve the original
 * anon-key client as a compatibility fallback. Local/same-phone gameplay
 * still works when no Supabase environment is configured at all.
 */
let legacyClient: SupabaseClient | null = null;

export function isLovableCloudSupabase(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  return Boolean(env["VITE_SUPABASE_URL"] && env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
}

/** Returns null when Supabase env vars are absent so local mode stays fully functional. */
export function getSupabaseClient(): SupabaseClient | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const url = env["VITE_SUPABASE_URL"];
  const publishableKey = env["VITE_SUPABASE_PUBLISHABLE_KEY"];

  // IMPORTANT: reuse Lovable's generated client rather than creating a
  // second browser client with independent auth storage/session state.
  if (url && publishableKey) {
    return lovableCloudSupabase as unknown as SupabaseClient;
  }

  if (legacyClient) return legacyClient;

  const anonKey = env["VITE_SUPABASE_ANON_KEY"];
  if (!url || !anonKey) return null;

  legacyClient = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return legacyClient;
}
