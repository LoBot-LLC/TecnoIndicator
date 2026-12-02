import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createClient } from "../supabase/server";
import { alertsConfigured, emailConfigured } from "../supabase/admin";
import { ALERT_COLUMNS, EVENT_COLUMNS, MAX_ALERTS, type AlertsSnapshot } from "./types";

export interface AlertContext { client: SupabaseClient; user: User }

export async function verifiedAlertContext(): Promise<AlertContext | null> {
  if (!alertsConfigured()) return null;
  const client = await createClient();
  if (!client) return null;
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || !user.email_confirmed_at || user.is_anonymous) return null;
  return { client, user };
}

/** RLS is the primary boundary; explicit owner filters are defense in depth. */
export async function readAlerts(context: AlertContext): Promise<AlertsSnapshot> {
  const { client, user } = context;
  const [alerts, events] = await Promise.all([
    client.from("price_alerts").select(ALERT_COLUMNS).eq("user_id", user.id).order("created_at", { ascending: false }).limit(MAX_ALERTS),
    client.from("price_alert_events").select(EVENT_COLUMNS).eq("user_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (alerts.error || events.error) throw new Error("alerts_unavailable");
  return {
    status: "ready", user: { id: user.id, email: user.email ?? "" },
    alerts: alerts.data as unknown as AlertsSnapshot["alerts"],
    events: events.data as unknown as AlertsSnapshot["events"], emailAvailable: emailConfigured(),
  };
}

/** Called by the Server Component, so rules/history are present in the SSR HTML. */
export async function initialAlertsSnapshot(): Promise<AlertsSnapshot> {
  const empty = { user: null, alerts: [], events: [], emailAvailable: emailConfigured() };
  if (!alertsConfigured()) return { ...empty, status: "unavailable" };
  try {
    const context = await verifiedAlertContext();
    return context ? await readAlerts(context) : { ...empty, status: "signed-out" };
  } catch {
    return { ...empty, status: "error" };
  }
}
