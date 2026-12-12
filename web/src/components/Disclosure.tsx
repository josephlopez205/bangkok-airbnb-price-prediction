// Progressive disclosure: secondary detail stays folded until it is asked for.
import { useEffect, useId, useState, type ReactNode } from "react";

interface Props {
  title: ReactNode;
  /** One line describing what is inside, shown while folded. */
  summary?: ReactNode;
  defaultOpen?: boolean;
  /** Opens the section (e.g. when a field inside has an error); the user can still fold it again. */
  forceOpen?: boolean;
  className?: string;
  children: ReactNode;
}

export default function Disclosure({ title, summary, defaultOpen = false, forceOpen = false, className = "", children }: Props) {
  const [open, setOpen] = useState(defaultOpen || forceOpen);
  const id = useId();
  useEffect(() => { if (forceOpen) setOpen(true); }, [forceOpen]);

  return (
    <div className={`disclosure-block ${open ? "is-open" : ""} ${className}`}>
      <button type="button" className="disclosure-head" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <span className="disclosure-chevron" aria-hidden="true" />
        <span className="disclosure-title">{title}</span>
        {!open && summary && <span className="disclosure-summary">{summary}</span>}
      </button>
      <div id={id} className="disclosure-body" hidden={!open}>{children}</div>
    </div>
  );
}

/** "Show all 8" / "Show fewer" for a list cut to its first few items. */
export function ShowMore({ total, shown, expanded, onToggle, noun }: {
  total: number; shown: number; expanded: boolean; onToggle: () => void; noun: string;
}) {
  if (total <= shown) return null;
  return (
    <button type="button" className="show-more" aria-expanded={expanded} onClick={onToggle}>
      {expanded ? `Show fewer ${noun}` : `Show all ${total} ${noun}`}
      <span aria-hidden="true">{expanded ? "↑" : "↓"}</span>
    </button>
  );
}
