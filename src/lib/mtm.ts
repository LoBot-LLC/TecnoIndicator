/**
 * TecnoIndicator — Position Capture + Mark-to-Market (MTM) Engine.
 *
 * Captures commodity positions from CSV input, values them against a forward
 * curve derived from the TecnoIndicator model, and keeps an append-only MTM
 * history per position in localStorage.
 *
 * Everything runs client-side — no backend required. localStorage access is
 * guarded so the module is safe to import during SSR.
 */

import { COMMODITIES, commodityById, type CommodityId } from "./model";

/* ------------------------------------------------------------------ */
/* Types                                                              */
/* ------------------------------------------------------------------ */

export interface Position {
  id: string;
  commodity: CommodityId;
  contract: string;
  qty: number;
  counterparty: string;
  entity: string;
  createdAt: string;
}

export interface MTMRecord {
  positionId: string;
  /** ISO date string (YYYY-MM-DD or full ISO timestamp). */
  date: string;
  mtm: number;
  fxRate: number;
  discountFactor: number;
  forwardPrice: number;
  qty: number;
}

/* ------------------------------------------------------------------ */
/* CSV parsing                                                        */
/* ------------------------------------------------------------------ */

const REQUIRED_HEADERS = [
  "commodity",
  "contract",
  "qty",
  "counterparty",
  "entity",
] as const;

/**
 * Parse a single CSV line into fields, honouring RFC 4180 double-quote
 * escaping. Handles quoted fields containing commas, CR/LF and escaped quotes.
 */
function parseCSVLine(line: string): string[] {
  const fields: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(field);
      field = "";
    } else {
      field += ch;
    }
  }
  fields.push(field);
  return fields;
}

/** Coerce a raw commodity string to a CommodityId, or null when unknown. */
function toCommodityId(raw: string): CommodityId | null {
  const value = raw.trim().toLowerCase();
  for (const c of COMMODITIES) {
    if (c.id === value || c.short.toLowerCase() === value || c.name.toLowerCase() === value) {
      return c.id;
    }
  }
  return null;
}

/**
 * Parse a positions CSV document.
 *
 * Required headers (case-insensitive): commodity, contract, qty, counterparty,
 * entity. Rows with a non-numeric or missing `qty` are skipped. An `id` column
 * is optional; when absent a stable id is generated from the row contents.
 */
export function parsePositionsCSV(text: string): Position[] {
  const lines = text
    .split(/\r\n|\r|\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) return [];

  const headers = parseCSVLine(lines[0]).map((h) => h.trim().toLowerCase());
  const index = (name: (typeof REQUIRED_HEADERS)[number]): number =>
    headers.indexOf(name);

  const positions: Position[] = [];
  const createdAt = new Date().toISOString();

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCSVLine(lines[i]);
    const get = (name: (typeof REQUIRED_HEADERS)[number]): string => {
      const at = index(name);
      return at >= 0 && at < cols.length ? cols[at].trim() : "";
    };

    const qtyRaw = get("qty");
    const qty = Number(qtyRaw);
    if (qtyRaw === "" || !Number.isFinite(qty)) continue;

    const commodity = toCommodityId(get("commodity"));
    if (!commodity) continue;

    const contract = get("contract");
    const counterparty = get("counterparty");
    const entity = get("entity");

    const idCol = headers.indexOf("id");
    const id =
      idCol >= 0 && idCol < cols.length && cols[idCol].trim() !== ""
        ? cols[idCol].trim()
        : `pos-${commodity}-${contract || "na"}-${i}`;

    positions.push({
      id,
      commodity,
      contract,
      qty,
      counterparty,
      entity,
      createdAt,
    });
  }

  return positions;
}

/* ------------------------------------------------------------------ */
/* Valuation                                                          */
/* ------------------------------------------------------------------ */

/**
 * Mark-to-market value of a position.
 *
 *   mtm = qty × forwardPrice × fxRate × discountFactor
 */
export function computeMTM(
  position: Position,
  forwardPrice: number,
  fxRate: number,
  discountFactor: number,
): number {
  return position.qty * forwardPrice * fxRate * discountFactor;
}

/**
 * Derive a forward price for a commodity at a given offset (in years) using
 * the TecnoIndicator base price and CAGR:
 *
 *   forward = base × (1 + cagr)^offsetYears
 */
export function deriveForwardPrice(
  commodity: CommodityId,
  offsetYears: number,
): number {
  const c = commodityById(commodity);
  const t = Number.isFinite(offsetYears) ? offsetYears : 0;
  return c.base * Math.pow(1 + c.cagr, t);
}

/**
 * Alias for {@link deriveForwardPrice}: the forward price implied by the
 * commodity's model curve at `contractMonthOffset` months from today.
 */
export function forwardPriceFromCurve(
  commodity: CommodityId,
  contractMonthOffset: number,
): number {
  const months = Number.isFinite(contractMonthOffset) ? contractMonthOffset : 0;
  return deriveForwardPrice(commodity, months / 12);
}

/* ------------------------------------------------------------------ */
/* History (localStorage, append-only)                                */
/* ------------------------------------------------------------------ */

const HISTORY_PREFIX = "mtm:history:";

function historyKey(positionId: string): string {
  return `${HISTORY_PREFIX}${positionId}`;
}

/** True when a usable localStorage is available (browser, not SSR). */
function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && !!window.localStorage;
  } catch {
    return false;
  }
}

/**
 * Append an MTM record to a position's history. The stored array is
 * append-only; existing records are never mutated or removed.
 */
export function appendHistory(positionId: string, record: MTMRecord): void {
  if (!hasLocalStorage()) return;
  try {
    const key = historyKey(positionId);
    const existing = getHistory(positionId);
    const next = [...existing, record];
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    /* Quota or serialization failure — fail silently, never throw in UI. */
  }
}

/** Read a position's MTM history (oldest first). Returns [] when unavailable. */
export function getHistory(positionId: string): MTMRecord[] {
  if (!hasLocalStorage()) return [];
  try {
    const raw = window.localStorage.getItem(historyKey(positionId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isMTMRecord);
  } catch {
    return [];
  }
}

function isMTMRecord(value: unknown): value is MTMRecord {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.positionId === "string" &&
    typeof r.date === "string" &&
    typeof r.mtm === "number" &&
    typeof r.fxRate === "number" &&
    typeof r.discountFactor === "number" &&
    typeof r.forwardPrice === "number" &&
    typeof r.qty === "number"
  );
}

/* ------------------------------------------------------------------ */
/* Formatting helpers                                                 */
/* ------------------------------------------------------------------ */

/** Format a number as USD with a fixed number of decimals. */
export const fmtMTM = (value: number, decimals = 2): string =>
  value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

/** Format a signed MTM value, prefixing "+" for gains. */
export const fmtSignedMTM = (value: number, decimals = 2): string => {
  const sign = value > 0 ? "+" : "";
  return sign + fmtMTM(value, decimals);
};

/** Format a quantity with thousands separators (up to 4 decimals). */
export const fmtQty = (value: number): string =>
  value.toLocaleString("en-US", { maximumFractionDigits: 4 });

/** Format an FX rate to 4 decimals. */
export const fmtFxRate = (value: number): string =>
  value.toLocaleString("en-US", {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  });

/** Format a discount factor to 6 decimals. */
export const fmtDiscountFactor = (value: number): string =>
  value.toFixed(6);

/** Format an ISO date string as a human-readable date (empty on failure). */
export const fmtRecordDate = (iso: string): string => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};