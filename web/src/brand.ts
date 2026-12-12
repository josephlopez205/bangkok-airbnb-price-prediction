// One place for the brand name, so a rename is a one-line change.
export const PRODUCT = "Talat";
// ตลาด (talàat): Thai for "market". The product reads Bangkok's market for rooms.
export const PRODUCT_THAI = "ตลาด";
export const PRODUCT_MEANING = "market";
export const TAGLINE = "Pricing intelligence for Bangkok short-term rentals";

// Headline figures, from reports/model_card.md (test set, evaluated once).
export const FIGURES = {
  improvementPct: "26.9%", // MAE improvement over the district + room-type median
  typicalErrorPct: "23%", // median absolute % error (baseline: 37%)
  rangeCoverage: "78.6%", // share of actual prices inside the 80% range, earlier snapshot
};
