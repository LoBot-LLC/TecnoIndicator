"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getUserKey } from "../lib/alerts/userKey";

/* ------------------------------------------------------------------ */
/* Types (shared contract from ALERTS_PLAN.md)                         */
/* ------------------------------------------------------------------ */

export type AlertCommodity = "oil" | "electricity" | "water";
export type AlertRegion =
  | "global"
  | "americas"
  | "europe"
  | "asia"
  | "africa"
  | "oceania";
export type AlertDirection = "above" | "below";
export type AlertChannel = "in_app" | "email";

export interface AlertInput {
  commodity: AlertCommodity;
  region: AlertRegion;
  direction: AlertDirection;
  threshold: number;
  year_from: number;
  year_to: number;
  channel: AlertChannel;
  email?: string | null;
}

export interface PriceAlert extends AlertInput {
  id: string;
  active: boolean;
  created_at?: string;
}

export interface AlertEvent {
  id: string;
  alert_id: string;
  triggered_at: string;
  price: number;
  message: string;
  delivered_email: boolean;
}

interface AlertsResponse {
  alerts?: PriceAlert[];
  events?: AlertEvent[];
  reason?: string;
  error?: string;
}

interface TriggeredAlertNotice {
  alertId?: string;
  message?: string;
  price?: number;
  id?: string;
}

interface EvaluateResponse {
  ok?: boolean;
  triggered?: TriggeredAlertNotice[];
  checked?: number;
  reason?: string;
  error?: string;
}

interface ApiErrorShape {
  error?: { code?: string; message?: string } | string;
}

/** Extracts a human-readable message from the API error envelope ({ error: { message } }). */
function errorMessage(data: ApiErrorShape, fallback: string): string {
  if (!data.error) return fallback;
  if (typeof data.error === "string") return data.error;
  return data.error.message ?? fallback;
}

function toEvent(n: TriggeredAlertNotice): AlertEvent | null {
  const id = n.id ?? n.alertId;
  if (!id) return null;
  return {
    id,
    alert_id: id,
    triggered_at: new Date().toISOString(),
    price: typeof n.price === "number" ? n.price : 0,
    message: n.message ?? "",
    delivered_email: false,
  };
}

export interface UseAlertsReturn {
  alerts: PriceAlert[];
  events: AlertEvent[];
  /** Events from the most recent evaluation that were previously unseen. */
  newEvents: AlertEvent[];
  loading: boolean;
  saving: boolean;
  evaluating: boolean;
  error: string | null;
  /** False when the backend reports Supabase is not configured. */
  configured: boolean;
  refresh: () => Promise<void>;
  createAlert: (input: AlertInput) => Promise<boolean>;
  removeAlert: (id: string) => Promise<void>;
  evaluate: () => Promise<void>;
  dismissNewEvents: () => void;
}

export function useAlerts(): UseAlertsReturn {
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [newEvents, setNewEvents] = useState<AlertEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState(true);
  const knownEventIdsRef = useRef<Set<string> | null>(null);

  const userKey = useCallback(() => getUserKey(), []);

  const refresh = useCallback(async () => {
    const key = userKey();
    if (!key) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/alerts?user_key=${encodeURIComponent(key)}`);
      const data = (await res.json().catch(() => ({}))) as AlertsResponse;
      if (!res.ok) {
        setConfigured(data.reason !== "supabase_not_configured");
        setError(data.reason === "supabase_not_configured" ? null : errorMessage(data, `HTTP ${res.status}`));
        return;
      }
      if (data.reason === "supabase_not_configured") {
        setConfigured(false);
        setAlerts([]);
        setEvents([]);
        setError(null);
        return;
      }
      setConfigured(true);
      setError(null);
      setAlerts(Array.isArray(data.alerts) ? data.alerts : []);
      const list = Array.isArray(data.events) ? data.events : [];
      setEvents(list);
      if (knownEventIdsRef.current === null) {
        knownEventIdsRef.current = new Set(list.map((e) => e.id));
      } else {
        const fresh = list.filter((e) => !knownEventIdsRef.current!.has(e.id));
        if (fresh.length > 0) setNewEvents((prev) => [...fresh, ...prev].slice(0, 5));
        for (const e of list) knownEventIdsRef.current.add(e.id);
      }
    } catch {
      setError("Network error while loading alerts");
    } finally {
      setLoading(false);
    }
  }, [userKey]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const createAlert = useCallback(
    async (input: AlertInput): Promise<boolean> => {
      const key = userKey();
      if (!key) return false;
      setSaving(true);
      try {
        const res = await fetch("/api/alerts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...input, user_key: key }),
        });
        const data = (await res.json().catch(() => ({}))) as AlertsResponse & {
          alert?: PriceAlert;
        };
        if (data.reason === "supabase_not_configured") {
          setConfigured(false);
          setError(null);
          return false;
        }
        if (!res.ok) {
          setError(errorMessage(data, `HTTP ${res.status}`));
          return false;
        }
        setConfigured(true);
        setError(null);
        if (data.alert) setAlerts((prev) => [...prev, data.alert as PriceAlert]);
        return true;
      } catch {
        setError("Network error while creating alert");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [userKey],
  );

  const removeAlert = useCallback(
    async (id: string) => {
      const key = userKey();
      if (!key) return;
      try {
        const res = await fetch(
          `/api/alerts?id=${encodeURIComponent(id)}&user_key=${encodeURIComponent(key)}`,
          { method: "DELETE" },
        );
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as AlertsResponse;
          if (data.reason === "supabase_not_configured") {
            setConfigured(false);
            return;
          }
          setError(errorMessage(data, `HTTP ${res.status}`));
          return;
        }
        setConfigured(true);
        setError(null);
        setAlerts((prev) => prev.filter((a) => a.id !== id));
      } catch {
        setError("Network error while deleting alert");
      }
    },
    [userKey],
  );

  const evaluate = useCallback(async () => {
    const key = userKey();
    if (!key) return;
    setEvaluating(true);
    try {
      const res = await fetch(`/api/alerts/evaluate?user_key=${encodeURIComponent(key)}`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as EvaluateResponse;
      if (data.reason === "supabase_not_configured") {
        setConfigured(false);
        return;
      }
      if (!res.ok) return;
      setConfigured(true);
      const triggeredList = Array.isArray(data.triggered) ? data.triggered : [];
      if (triggeredList.length > 0) {
        const events = triggeredList
          .map(toEvent)
          .filter((e): e is AlertEvent => e !== null);
        if (events.length > 0) {
          if (knownEventIdsRef.current === null) knownEventIdsRef.current = new Set();
          const fresh = events.filter((e) => !knownEventIdsRef.current!.has(e.id));
          for (const e of events) knownEventIdsRef.current.add(e.id);
          if (fresh.length > 0) setNewEvents((prev) => [...fresh, ...prev].slice(0, 5));
          setEvents((prev) => [...fresh, ...prev].slice(0, 50));
        }
      }
    } catch {
      /* evaluation is best-effort; surface nothing to avoid noisy UI */
    } finally {
      setEvaluating(false);
    }
  }, [userKey]);

  const dismissNewEvents = useCallback(() => setNewEvents([]), []);

  return {
    alerts,
    events,
    newEvents,
    loading,
    saving,
    evaluating,
    error,
    configured,
    refresh,
    createAlert,
    removeAlert,
    evaluate,
    dismissNewEvents,
  };
}
