import { createFileRoute, redirect } from "@tanstack/react-router";

/**
 * Superseded by /night/play (Phase 6's Game Night Director). Kept only as
 * a safe redirect for any stale link/bookmark from before this phase.
 */
export const Route = createFileRoute("/night/engine")({
  beforeLoad: () => {
    throw redirect({ to: "/night/play" });
  },
});
