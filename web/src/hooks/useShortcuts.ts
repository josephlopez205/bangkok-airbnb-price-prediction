import { useEffect, useRef } from "react";

const isTyping = (el: EventTarget | null) =>
  el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(el.tagName));

/** Two-key "g then x" navigation plus single keys. Ignored while typing in a field. */
export function useShortcuts(handlers: { goto: Record<string, () => void>; keys?: Record<string, () => void> }) {
  const ref = useRef(handlers);
  ref.current = handlers;

  useEffect(() => {
    let pendingG = 0;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
      const key = e.key.toLowerCase();
      if (pendingG && Date.now() - pendingG < 1200) {
        pendingG = 0;
        const go = ref.current.goto[key];
        if (go) {
          e.preventDefault();
          go();
        }
        return;
      }
      if (key === "g") {
        pendingG = Date.now();
        return;
      }
      const fn = ref.current.keys?.[e.key];
      if (fn) {
        e.preventDefault();
        fn();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Ctrl/⌘+Enter, which works even while typing (it is how you submit from the form). */
export function useSubmitShortcut(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        ref.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

export const MOD_KEY = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
