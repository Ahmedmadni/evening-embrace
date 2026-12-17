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

/**
 * Privacy reset: remove every on-device game slice (all after-hours: /
 * afterhours: keys) from browser storage and the ephemeral memory map.
 * This is the one place allowed to touch window.localStorage directly for
 * game data; account/auth storage uses its own adapter and is untouched.
 */
export function clearAllLocalPlayData(): void {
  ephemeralItems.clear();
  if (typeof window === "undefined") return;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && (key.startsWith("after-hours:") || key.startsWith("afterhours:"))) {
        keys.push(key);
      }
    }
    keys.forEach((key) => storage.removeItem(key));
  }
}
