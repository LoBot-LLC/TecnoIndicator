import { createClient } from "./supabase";

export type AlertDirection = "above" | "below";

export interface AlertRule {
  id: string;
  userId?: string | null;
  commodity: string;
  region: string;
  lowerThreshold: number | null;
  upperThreshold: number | null;
  horizonYear: number;
  direction: AlertDirection;
  createdAt?: string;
  dismissed?: boolean;
}

export interface AlertTriggeredEvent {
  ruleId?: string;
  commodity: string;
  region: string;
  thresholdType: "lower" | "upper";
  value: number;
  threshold: number;
  direction: AlertDirection;
  horizonYear: number;
  triggeredAt: string;
}

export async function evaluateAlerts(input: {
  region: string;
  horizon: number;
  envelope: any;
  alerts: AlertRule[];
}): Promise<AlertTriggeredEvent[]> {
  const client = await createClient();
  const triggered: AlertTriggeredEvent[] = [];
  const startYear = new Date().getFullYear();

  for (const alert of input.alerts) {
    if (alert.dismissed) continue;

    // Determine the forecast year this alert refers to
    const forecastYear = startYear + (alert.horizonYear - 1);
    const band = input.envelope.bands.find(
      (b: any) => b.year === forecastYear
    );
    if (!band) continue;

    const bandValues = band[alert.commodity];
    if (!bandValues) continue;

    const bandMin = bandValues.min;
    const bandMax = bandValues.max;

    const threshold = alert.direction === "below" ? alert.lowerThreshold : alert.upperThreshold;
    if (threshold == null) continue;

    const bandValue = alert.direction === "below" ? bandMin : bandMax;
    const crossesThreshold = alert.direction === "below" ? threshold > bandValue : threshold < bandValue;

    if (crossesThreshold) {
      triggered.push({
        ruleId: alert.id,
        commodity: alert.commodity,
        region: alert.region,
        thresholdType: alert.direction === "below" ? "lower" : "upper",
        value: threshold,
        threshold: threshold,
        direction: alert.direction,
        horizonYear: alert.horizonYear,
        triggeredAt: new Date().toISOString(),
      });
    }
  }

  // Insert into alert_events if any triggered
  if (triggered.length > 0) {
    try {
      for (const event of triggered) {
        await client.from("alert_events").insert({
          rule_id: event.ruleId,
          commodity: event.commodity,
          region: event.region,
          horizon_year: event.horizonYear,
          triggered_at: event.triggeredAt,
          band_value: event.value,
          threshold_value: event.threshold,
          direction: event.direction,
          email_sent: false,
          dismissed: false,
        });
      }
    } catch (error) {
      console.error("Alert evaluation insert failed:", error);
    }
  }

  return triggered;
}
