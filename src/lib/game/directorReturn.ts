import {
  completeCurrentRound,
  loadDirectorState,
  saveDirectorState,
  type DirectorGameResult,
} from "./gameDirector";

/**
 * Shared completion hook every mini-game calls at its genuine "done, back
 * to the night" CTA (never at a plain exit) when it was launched with
 * `returnTo=/night/play`. Exiting mid-round must never call this — leaving
 * the Director round "active" is what makes /night/play show "الجولة لم
 * تكتمل" / resume-or-cancel on return (#52), instead of silently marking
 * an abandoned round as finished.
 */
export function reportDirectorRoundResult(sessionId: string, result: DirectorGameResult) {
  const state = loadDirectorState(sessionId);
  if (!state) return;
  saveDirectorState(completeCurrentRound(state, result));
}
