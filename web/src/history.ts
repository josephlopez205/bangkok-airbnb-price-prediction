// Drafts and recent pricings, kept in this browser only (localStorage), per signed-in email.
import type { Prediction } from "./api";
import type { ListingForm } from "./listing";

export interface HistoryEntry {
  id: string;
  at: string;
  form: ListingForm;
  suggested: number;
  range: [number, number];
  cautions: number;
}

const MAX = 25;
const key = (kind: "draft" | "history", email: string) => `talat.${kind}.${email}`;

function read<T>(k: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(k);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const loadDraft = (email: string) => read<ListingForm | null>(key("draft", email), null);
export const saveDraft = (email: string, form: ListingForm) => localStorage.setItem(key("draft", email), JSON.stringify(form));
export const clearDraft = (email: string) => localStorage.removeItem(key("draft", email));

export const loadHistory = (email: string) => read<HistoryEntry[]>(key("history", email), []);

export function pushHistory(email: string, form: ListingForm, p: Prediction): HistoryEntry[] {
  const entry: HistoryEntry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    at: new Date().toISOString(),
    form,
    suggested: p.suggested_price_thb,
    range: p.range_thb,
    cautions: p.cautions.length,
  };
  const next = [entry, ...loadHistory(email)].slice(0, MAX);
  localStorage.setItem(key("history", email), JSON.stringify(next));
  return next;
}

export function removeHistory(email: string, id: string): HistoryEntry[] {
  const next = loadHistory(email).filter((h) => h.id !== id);
  localStorage.setItem(key("history", email), JSON.stringify(next));
  return next;
}

export const clearHistory = (email: string) => localStorage.removeItem(key("history", email));

export const roomLabel = (r: string) => (r === "Entire home/apt" ? "Entire place" : r);
