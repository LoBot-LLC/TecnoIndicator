import { REGIONS } from "../_shared/regions";
import { runFactorAnalysis, writeFactorWindow } from "./factor-analysis";
import { sanitizeError } from "../_shared/validation";
import type { RegionId } from "../_shared/types";
import { createClient } from "../../../src/lib/supabase";
import { type AlertRule } from "../../../src/lib/alerts";

export interface CronCurationResult {
  success: boolean;
  count: number;
  error?: string;
}

export async function handleCurateFactorsCron(req: Request): Promise<Response> {
  if (req.method !== "GET") {
    return Response.json(
      { success: false, error: "Method not allowed" },
      { status: 405, headers: { Allow: "GET" } },
    );
  }

  try {
    const results: Record<string, CronCurationResult> = {};
    const scopes: RegionId[] = ["global", ...REGIONS];

    for (const scope of scopes) {
      try {
        const result = await runFactorAnalysis(scope);
        await writeFactorWindow(scope, result.factors, result.aiCurated);
        results[scope] = { success: true, count: result.factors.length };
      } catch (error) {
        results[scope] = {
          success: false,
          count: 0,
          error: sanitizeError(String(error)),
        };
      }
    }

    // Run alert evaluation after factor curation
    await runAlertEvaluationAfterCuration();

    return Response.json(
      { success: true, curated: results, timestamp: new Date().toISOString() },
      { status: 200 },
    );
  } catch (error) {
    console.error("Cron curation error:", sanitizeError(String(error)));
    return Response.json({ success: false, error: "Cron curation failed" }, { status: 500 });
  }
}

async function runAlertEvaluationAfterCuration(): Promise<void> {
  const client = await createClient();

  // Fetch all active (non-dismissed) alert rules
  const { data: alerts, error } = await client
    .from("alert_rules")
    .select("*")
    .eq("dismissed", false);

  if (error) {
    console.error("Error fetching alerts for cron evaluation:", error);
    return;
  }

  const activeAlerts = (alerts as AlertRule[]) || [];
  if (activeAlerts.length === 0) return;

  // Build a global forecast envelope for alert evaluation
  const startYear = new Date().getFullYear();
  const horizon = 10;
  const profile = {
    bases: { oil: 104.86, electricity: 166, water: 2.5 },
  };

  const bands = [];
  for (let t = 0; t <= horizon; t++) {
    const year = startYear + t;
    bands.push({
      year,
      label: String(year),
      oil: {
        avg: profile.bases.oil * Math.pow(1.038, t),
        min: profile.bases.oil * Math.pow(1.038, t) * 0.85,
        max: profile.bases.oil * Math.pow(1.038, t) * 1.2,
      },
      electricity: {
        avg: profile.bases.electricity * Math.pow(1.046, t),
        min: profile.bases.electricity * 0.8,
        max: profile.bases.electricity * 1.3,
      },
      water: {
        avg: profile.bases.water * Math.pow(1.05, t),
        min: profile.bases.water * 0.8,
        max: profile.bases.water * 1.5,
      },
    });
  }

  const envelope: any = {
    version: 1 as const,
    region: "global",
    generatedAt: new Date().toISOString(),
    horizonYears: horizon,
    units: { oil: "USD/bbl", electricity: "USD/MWh", water: "USD/m³" } as const,
    bands,
    factors: [],
    sources: [],
    meta: { cached: false, cacheKey: "forecast:global:10", servedFrom: "fallback" },
  };

  // Evaluate each active alert against the forecast
  for (const alert of activeAlerts) {
    if (alert.dismissed) continue;

    // Determine the forecast year this alert refers to
    const forecastYear = startYear + (alert.horizonYear - 1);
    const band = envelope.bands.find(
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
    const crossesThreshold = alert.direction === "below"
      ? threshold > bandValue
      : threshold < bandValue;

    if (crossesThreshold) {
      await client.from("alert_events").insert({
        rule_id: alert.id,
        commodity: alert.commodity,
        region: alert.region,
        horizon_year: alert.horizonYear,
        triggered_at: new Date().toISOString(),
        band_value: bandValue,
        threshold_value: threshold,
        direction: alert.direction,
        email_sent: false,
        dismissed: false,
      });
    }
  }
}
