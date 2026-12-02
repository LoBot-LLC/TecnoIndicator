import type { AlertInput, AlertMatch } from "./types";

export interface Evaluation { covered: boolean; match: AlertMatch | null }

/**
 * A rule matches if ANY year in the inclusive range strictly exceeds/falls below
 * the selected band. Missing/invalid/partial data never re-arms an alert.
 */
export function evaluateAlert(rule: AlertInput, bands: unknown): Evaluation {
  if (!rule.enabled || !Array.isArray(bands)) return { covered: false, match: null };
  const rows = new Map<number, number>();
  for (const row of bands) {
    if (!row || typeof row !== "object" || !Number.isInteger(row.year)) continue;
    if (row.year < rule.year_start || row.year > rule.year_end) continue;
    const band = row[rule.commodity];
    if (!band || ![band.min, band.avg, band.max].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0) ||
        band.min > band.avg || band.avg > band.max || rows.has(row.year)) return { covered: false, match: null };
    rows.set(row.year, band[rule.band]);
  }
  let match: AlertMatch | null = null;
  for (let year = rule.year_start; year <= rule.year_end; year++) {
    const value = rows.get(year);
    if (value === undefined) return { covered: false, match: null };
    if (!match && (rule.comparison === "above" ? value > rule.threshold : value < rule.threshold)) match = { year, value };
  }
  return { covered: true, match };
}
