import { ALERT_BANDS, ALERT_COMMODITIES, ALERT_REGIONS, type AlertInput } from "./types";

export class AlertValidationError extends Error {}
const member = <T extends string>(value: unknown, list: readonly T[]): value is T =>
  typeof value === "string" && list.includes(value as T);

/** Strict allowlist: never accept owner IDs, recipients, or evaluator state. */
export function parseAlertInput(value: unknown, year = new Date().getUTCFullYear()): AlertInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AlertValidationError("invalid_alert");
  const v = value as Record<string, unknown>;
  const keys = ["commodity", "region", "band", "comparison", "threshold", "year_start", "year_end", "email_enabled", "enabled", "language"];
  if (Object.keys(v).some((key) => !keys.includes(key))) throw new AlertValidationError("invalid_alert");
  if (!member(v.commodity, ALERT_COMMODITIES) || !member(v.region, ALERT_REGIONS) ||
      !member(v.band, ALERT_BANDS) || !member(v.comparison, ["above", "below"] as const) ||
      !member(v.language, ["en", "es", "vi"] as const) ||
      typeof v.email_enabled !== "boolean" || typeof v.enabled !== "boolean" ||
      typeof v.threshold !== "number" || !Number.isFinite(v.threshold) || v.threshold <= 0 || v.threshold > 1e9 ||
      typeof v.year_start !== "number" || typeof v.year_end !== "number" ||
      !Number.isInteger(v.year_start) || !Number.isInteger(v.year_end) ||
      v.year_start < year || v.year_end > year + 10 || v.year_end < v.year_start) {
    throw new AlertValidationError("invalid_alert");
  }
  return {
    commodity: v.commodity, region: v.region, band: v.band, comparison: v.comparison,
    threshold: v.threshold, year_start: v.year_start, year_end: v.year_end,
    email_enabled: v.email_enabled, enabled: v.enabled, language: v.language,
  };
}

export const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

/** Mutations are browser-only and require a same-origin request (CSRF defense). */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const source = new URL(origin);
    const url = new URL(request.url);
    // Next's request URL can contain its bind address behind a reverse proxy.
    // The browser's Host remains the authority; never accept arbitrary Origin.
    const host = request.headers.get("host") || url.host;
    const forwarded = request.headers.get("x-forwarded-proto");
    const protocol = forwarded === "https" || forwarded === "http" ? `${forwarded}:` : url.protocol;
    return source.origin === origin && source.host === host && source.protocol === protocol;
  } catch { return false; }
}
