import { createServerFn } from "@tanstack/react-start";

export type RemotePublicConfig = {
  url: string | null;
  publishableKey: string | null;
};

function firstNonEmpty(...values: Array<string | undefined>): string | null {
  return values.find((value) => typeof value === "string" && value.trim().length > 0) ?? null;
}

/**
 * Lovable Cloud always keeps the canonical Supabase configuration on the
 * server. Vite-prefixed values are convenient when they are injected into the
 * browser build, but Remote Play must not disappear just because a deployed
 * build only received the server-side names.
 *
 * Both values returned here are intentionally public client configuration.
 * The service-role key is never read or returned by this function.
 */
export const getRemotePublicConfig = createServerFn({ method: "GET" }).handler(
  async (): Promise<RemotePublicConfig> => ({
    url: firstNonEmpty(
      process.env["SUPABASE_URL"],
      process.env["VITE_SUPABASE_URL"],
    ),
    publishableKey: firstNonEmpty(
      process.env["SUPABASE_PUBLISHABLE_KEY"],
      process.env["SUPABASE_ANON_KEY"],
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"],
      process.env["VITE_SUPABASE_ANON_KEY"],
    ),
  }),
);
