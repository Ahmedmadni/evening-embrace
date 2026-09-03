import { createServerFn } from "@tanstack/react-start";

export type RemotePublicConfig = {
  url: string | null;
  publishableKey: string | null;
};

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
    url: process.env["SUPABASE_URL"] ?? null,
    publishableKey: process.env["SUPABASE_PUBLISHABLE_KEY"] ?? null,
  }),
);
