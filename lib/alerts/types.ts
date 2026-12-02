export const ALERT_COMMODITIES = ["oil", "electricity", "water"] as const;
export const ALERT_REGIONS = ["global", "asia", "europe", "africa", "americas", "oceania"] as const;
export const ALERT_BANDS = ["min", "avg", "max"] as const;
export const ALERT_UNITS = { oil: "USD/bbl", electricity: "USD/MWh", water: "USD/m³" } as const;
export const MAX_ALERTS = 50;

export interface AlertInput {
  commodity: typeof ALERT_COMMODITIES[number];
  region: typeof ALERT_REGIONS[number];
  band: typeof ALERT_BANDS[number];
  comparison: "above" | "below";
  threshold: number;
  year_start: number;
  year_end: number;
  email_enabled: boolean;
  enabled: boolean;
  language: "en" | "es" | "vi";
}

export interface PriceAlert extends AlertInput {
  id: string;
  revision: number;
  condition_met: boolean;
  last_checked_at: string | null;
  last_triggered_at: string | null;
  created_at: string;
}

export interface AlertMatch { year: number; value: number }
export interface AlertPayload extends AlertInput, AlertMatch {
  forecast_generated_at: string;
  served_from: "model" | "fallback";
}
export interface AlertEvent {
  id: string;
  alert_id: string;
  created_at: string;
  read_at: string | null;
  payload: AlertPayload;
  email_status: "skipped" | "pending" | "sending" | "sent" | "failed" | "expired";
}
export interface AlertsSnapshot {
  status: "unavailable" | "signed-out" | "ready" | "error";
  user: { id: string; email: string } | null;
  alerts: PriceAlert[];
  events: AlertEvent[];
  emailAvailable: boolean;
}

/** The only columns ever exposed to user-scoped clients. */
export const ALERT_COLUMNS = "id,commodity,region,band,comparison,threshold,year_start,year_end,email_enabled,enabled,language,revision,condition_met,last_checked_at,last_triggered_at,created_at";
export const EVENT_COLUMNS = "id,alert_id,created_at,read_at,payload,email_status";
