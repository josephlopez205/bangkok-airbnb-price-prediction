import { useEffect, useRef } from "react";
import { MOD_KEY } from "../hooks/useShortcuts";

const ROWS: [string, string[]][] = [
  ["Get or update the price", [MOD_KEY, "Enter"]],
  ["Go to Price", ["g", "p"]],
  ["Go to Market", ["g", "m"]],
  ["Go to History", ["g", "h"]],
  ["Go to Pilot log", ["g", "l"]],
  ["Go to Model", ["g", "a"]],
  ["Show this sheet", ["?"]],
];

export default function ShortcutSheet({ onClose }: { onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="card modal" role="dialog" aria-modal="true" aria-labelledby="shortcut-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="shortcut-title">Keyboard shortcuts</h2>
        <ul className="shortcut-list">
          {ROWS.map(([label, keys]) => (
            <li key={label}>
              <span>{label}</span>
              <span>{keys.map((k) => <kbd key={k}>{k}</kbd>)}</span>
            </li>
          ))}
        </ul>
        <button ref={closeRef} type="button" className="btn btn-ghost" style={{ marginTop: 16, width: "100%" }} onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
