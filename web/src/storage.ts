// One-time move of browser storage from the old "soi." keys (before the rename to Talat) to "talat." keys,
// so existing sign-ins, drafts and history carry over. Safe to run on every load: it only acts on old keys.
const OLD = "soi.";
const NEW = "talat.";

export function migrateStorage() {
  try {
    const old: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(OLD)) old.push(k);
    }
    for (const k of old) {
      const next = NEW + k.slice(OLD.length);
      const value = localStorage.getItem(k);
      if (value != null && localStorage.getItem(next) == null) localStorage.setItem(next, value);
      localStorage.removeItem(k);
    }
  } catch {
    // Storage unavailable (private mode, blocked): nothing to move.
  }
}
