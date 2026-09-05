/**
 * Storage boundary for same-device games.
 *
 * Account mode delegates to browser localStorage so progress can resume.
 * Ephemeral mode keeps every game slice in memory and loses it on refresh/close.
 * Auth storage intentionally does not use this adapter.
 */
export type LocalPlayPersistenceMode = "persistent" | "ephemeral";

let mode: LocalPlayPersistenceMode = "ephemeral";
const ephemeralItems = new Map<string, string>();

export function setLocalPlayPersistenceMode(next: LocalPlayPersistenceMode): void {
  if (mode !== next) ephemeralItems.clear();
  mode = next;
}

export function getLocalPlayPersistenceMode(): LocalPlayPersistenceMode {
  return mode;
}

export const localPlayStorage: Pick<Storage, "getItem" | "setItem" | "removeItem"> = {
  getItem(key) {
    if (mode === "ephemeral") return ephemeralItems.get(key) ?? null;
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  },
  setItem(key, value) {
    if (mode === "ephemeral") {
      ephemeralItems.set(key, value);
      return;
    }
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, value);
  },
  removeItem(key) {
    if (mode === "ephemeral") {
      ephemeralItems.delete(key);
      return;
    }
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(key);
  },
};
