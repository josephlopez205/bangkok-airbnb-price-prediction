import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, ApiError, type Metadata } from "../api";
import type { Session } from "../auth";
import { PRODUCT, PRODUCT_THAI } from "../brand";
import BoatMark from "../components/BoatMark";
import { IconChip, IconClock, IconKeyboard, IconLog, IconLogout, IconMap, IconTag } from "../components/icons";
import ShortcutSheet from "../components/ShortcutSheet";
import { ToastProvider } from "../components/Toast";
import { loadHistory, type HistoryEntry } from "../history";
import { useShortcuts } from "../hooks/useShortcuts";
import type { ListingForm } from "../listing";
import AboutModel from "./AboutModel";
import History from "./History";
import Market from "./Market";
import PilotLog from "./PilotLog";
import PriceListing from "./PriceListing";

type Tab = "price" | "market" | "history" | "log" | "model";
const TABS: { id: Tab; label: string; icon: ReactNode; key: string }[] = [
  { id: "price", label: "Price a listing", icon: <IconTag />, key: "p" },
  { id: "market", label: "Market", icon: <IconMap />, key: "m" },
  { id: "history", label: "History", icon: <IconClock />, key: "h" },
  { id: "log", label: "Pilot log", icon: <IconLog />, key: "l" },
  { id: "model", label: "The model", icon: <IconChip />, key: "a" },
];

function tabFromHash(): Tab {
  const h = window.location.hash.replace("#", "");
  return TABS.some((t) => t.id === h) ? (h as Tab) : "price";
}

/** A request from History (or the empty state) to load a listing into the pricing form. */
export interface Reopen { form: ListingForm; nonce: number }

export default function Tool({ session, onSignOut }: { session: Session; onSignOut: () => void }) {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  const [meta, setMeta] = useState<Metadata | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory(session.email));
  const [reopen, setReopen] = useState<Reopen | null>(null);
  const [showKeys, setShowKeys] = useState(false);

  useEffect(() => {
    api.metadata().then(setMeta).catch((e: ApiError) => setError(e.errors.join(" ")));
    const onHash = () => {
      setTab(tabFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = (t: Tab) => { window.location.hash = t; };
  useShortcuts({
    goto: Object.fromEntries(TABS.map((t) => [t.key, () => go(t.id)])),
    keys: { "?": () => setShowKeys(true) },
  });

  const openListing = useCallback((form: ListingForm) => {
    setReopen({ form, nonce: Date.now() });
    window.location.hash = "price";
  }, []);

  const initials = session.email.slice(0, 2).toUpperCase();

  return (
    <ToastProvider>
      <div className="shell">
        <aside className="sidebar">
          <a className="side-brand" href="#price">
            <BoatMark size={26} />
            <span><b>{PRODUCT}</b><small lang="th">{PRODUCT_THAI}</small></span>
          </a>
          <nav className="side-nav" aria-label="Sections">
            {TABS.map((t) => (
              <a key={t.id} href={`#${t.id}`} className={`side-link ${tab === t.id ? "active" : ""}`}
                 aria-current={tab === t.id ? "page" : undefined} title={t.label}>
                {t.icon}
                <span className="side-label">{t.label}</span>
                {t.id === "history" && history.length > 0 && <span className="pill">{history.length}</span>}
              </a>
            ))}
          </nav>
          <div className="side-foot">
            {meta && (
              <div className="side-model" title={meta.model.status_note}>
                <span className="badge badge-pilot">Pilot</span>
                <span className="mono">model {meta.model.sha256.slice(0, 7)}</span>
              </div>
            )}
            <div className="side-user">
              <span className="avatar" aria-hidden="true">{initials}</span>
              <span className="side-user-email" title={session.email}>{session.email}</span>
              <div className="side-actions">
                <button type="button" className="btn btn-ghost btn-icon btn-shortcuts" onClick={() => setShowKeys(true)}
                        title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts"><IconKeyboard /></button>
                <button type="button" className="btn btn-ghost btn-icon" onClick={onSignOut}
                        title="Sign out" aria-label="Sign out"><IconLogout /></button>
              </div>
            </div>
          </div>
          <svg className="side-wave" viewBox="0 0 400 20" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 10 Q25 2 50 10 T100 10 T150 10 T200 10 T250 10 T300 10 T350 10 T400 10 V20 H0Z" />
          </svg>
        </aside>

        <div className="main">
          <main className="content">
            {error && (
              <div className="callout callout-error" role="alert">
                <strong>The pricing service is unavailable.</strong> {error}
              </div>
            )}
            {!meta && !error && <div className="loading">Loading pricing service…</div>}
            {meta && tab === "price" && (
              <PriceListing meta={meta} email={session.email} history={history} reopen={reopen}
                            onReopenConsumed={() => setReopen(null)} onHistory={setHistory} onOpen={openListing} />
            )}
            {tab === "market" && <Market />}
            {tab === "history" && (
              <History email={session.email} history={history} onChange={setHistory} onOpen={openListing} />
            )}
            {meta && tab === "log" && <PilotLog meta={meta} />}
            {meta && tab === "model" && <AboutModel meta={meta} />}
          </main>

          <footer className="footer">
            Suggestions are advisory and reviewed by an analyst before publishing. Listing data:{" "}
            <a href="https://insideairbnb.com/" target="_blank" rel="noreferrer">Inside Airbnb</a>{" "}
            (CC BY 4.0). Map © OpenStreetMap contributors.
          </footer>
        </div>
      </div>
      {showKeys && <ShortcutSheet onClose={() => setShowKeys(false)} />}
    </ToastProvider>
  );
}
