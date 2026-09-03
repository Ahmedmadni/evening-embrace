import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase as lovableCloudSupabase } from "@/integrations/supabase/client";
import { brokeredPreviewStorage } from "@/integrations/supabase/previewAuthStorage";

/**
 * Single Supabase client entry point for the app.
 *
 * Preferred order:
 * 1. Lovable's generated browser client when VITE public config is injected.
 * 2. A runtime client configured from the server's public Lovable Cloud config.
 * 3. The original VITE anon-key compatibility fallback.
 *
 * Local/same-phone gameplay still works when no Supabase configuration exists.
 */
let legacyClient: SupabaseClient | null = null;
let runtimeClient: SupabaseClient | null = null;
let runtimeLovableCloud = false;

export type RuntimeSupabaseConfig = {
  url: string;
  publishableKey: string;
};

function isNewSupabaseApiKey(value: string): boolean {
  return value.startsWith("sb_publishable_") || value.startsWith("sb_secret_");
}

function createSupabaseFetch(supabaseKey: string): typeof fetch {
  return (input, init) => {
    const headers = new Headers(
      typeof Request !== "undefined" && input instanceof Request ? input.headers : undefined,
    );

    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => headers.set(key, value));
    }

    // New Supabase publishable keys are opaque API keys, not bearer JWTs.
    if (isNewSupabaseApiKey(supabaseKey) && headers.get("Authorization") === `Bearer ${supabaseKey}`) {
      headers.delete("Authorization");
    }

    headers.set("apikey", supabaseKey);
    return fetch(input, { ...init, headers });
  };
}

function createRuntimeClient(url: string, publishableKey: string): SupabaseClient {
  return createClient(url, publishableKey, {
    global: {
      fetch: createSupabaseFetch(publishableKey),
    },
    auth: {
      storage: brokeredPreviewStorage(),
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
}

export function isLovableCloudSupabase(): boolean {
  const env = import.meta.env as Record<string, string | undefined>;
  return (
    runtimeLovableCloud ||
    Boolean(env["VITE_SUPABASE_URL"] && env["VITE_SUPABASE_PUBLISHABLE_KEY"])
  );
}

/**
 * Configure the browser client from public server-provided Lovable Cloud
 * values. The publishable key is designed to be exposed to the browser; no
 * service-role secret ever crosses this boundary.
 */
export function configureRuntimeSupabaseClient(config: RuntimeSupabaseConfig): SupabaseClient {
  if (runtimeClient) return runtimeClient;

  runtimeClient = createRuntimeClient(config.url, config.publishableKey);
  runtimeLovableCloud = true;
  return runtimeClient;
}

/** Returns null when no browser-visible Supabase configuration is available yet. */
export function getSupabaseClient(): SupabaseClient | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const url = env["VITE_SUPABASE_URL"];
  const publishableKey = env["VITE_SUPABASE_PUBLISHABLE_KEY"];

  // Reuse Lovable's generated client whenever the browser build has the
  // generated public variables. This keeps auth storage/session state unified.
  if (url && publishableKey) {
    return lovableCloudSupabase as unknown as SupabaseClient;
  }

  // If the deployed browser build did not receive VITE_* values, AuthProvider
  // can hydrate these same public values from a server function at runtime.
  if (runtimeClient) return runtimeClient;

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
