import { useToast } from "../components/Toast";
import { baht, shortDate } from "../format";
import { clearHistory, removeHistory, roomLabel, type HistoryEntry } from "../history";
import type { ListingForm } from "../listing";

interface Props {
  email: string;
  history: HistoryEntry[];
  onChange: (h: HistoryEntry[]) => void;
  onOpen: (form: ListingForm) => void;
}

function MiniRange({ value, range }: { value: number; range: [number, number] }) {
  const lo = range[0] * 0.7;
  const hi = range[1] * 1.3;
  const pos = (v: number) => `${((Math.log(v) - Math.log(lo)) / (Math.log(hi) - Math.log(lo))) * 100}%`;
  return (
    <div className="rangebar rangebar-mini" aria-hidden="true">
      <div className="rangebar-track">
        <div className="rangebar-band" style={{ left: pos(range[0]), right: `calc(100% - ${pos(range[1])})` }} />
        <span className="rangebar-marker" style={{ left: pos(value) }} />
      </div>
    </div>
  );
}

export default function History({ email, history, onChange, onOpen }: Props) {
  const toast = useToast();

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <span className="page-kicker">Your pricings</span>
          <h1>Recently priced</h1>
          <p className="muted">
            Listings you priced in this browser (up to the last 25), kept on this device only. Reopen one to price it again.
          </p>
        </div>
        {history.length > 0 && (
          <div className="page-actions">
            <button type="button" className="btn btn-danger btn-sm"
                    onClick={() => { clearHistory(email); onChange([]); toast("History cleared"); }}>
              Clear all
            </button>
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-icon" aria-hidden>↺</div>
          <h3>Nothing priced yet</h3>
          <p className="muted">Every listing you price is kept here, on this device only, so you can come back to it.</p>
          <a className="btn btn-primary" href="#price">Price a listing</a>
        </div>
      ) : (
        <div className="history-grid">
          {history.map((h, i) => (
            <article key={h.id} className="card history-card" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
              <div className="history-meta">
                <span>{shortDate(h.at)}</span>
                {h.cautions > 0 && <span className="text-warn">{h.cautions} caution{h.cautions > 1 ? "s" : ""}</span>}
              </div>
              <span className="price">{baht(h.suggested)}</span>
              <strong>{h.form.neighbourhood_cleansed || "District not set"}</strong>
              <span className="muted small">
                {roomLabel(h.form.room_type)} · {h.form.accommodates} guests · {h.form.bedrooms} bedroom{h.form.bedrooms === 1 ? "" : "s"}
              </span>
              <MiniRange value={h.suggested} range={h.range} />
              <span className="muted small">Likely {baht(h.range[0])}–{baht(h.range[1])}</span>
              <div className="history-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpen(h.form)}>Reopen & price</button>
                <button type="button" className="btn btn-ghost btn-sm"
                        onClick={() => { onChange(removeHistory(email, h.id)); toast("Removed from history"); }}>
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
