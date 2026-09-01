import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Single Supabase client for the app. Auth is optional — local/same-phone
 * gameplay never touches this. Only imported by the auth layer and any
 * future remote-play code.
 */
let client: SupabaseClient | null = null;

/** Returns null when Supabase env vars are absent so local mode stays fully functional. */
export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client;

  const env = import.meta.env as Record<string, string | undefined>;
  const url = env["VITE_SUPABASE_URL"];
  const anonKey = env["VITE_SUPABASE_ANON_KEY"];

  if (!url || !anonKey) return null;

  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  return client;
}
