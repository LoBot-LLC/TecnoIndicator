import { createClient } from "../../../src/lib/supabase";
import { AlertRule } from "../../../src/lib/alerts";
import { VALID_REGIONS, VALID_COMMODITIES } from "./forecast";
import type { CommodityId, RegionId } from "../_shared/types";

export interface AlertPayload {
  commodity: CommodityId;
  region: RegionId;
  horizonYear: number;
  lowerThreshold?: number | null;
  upperThreshold?: number | null;
  direction?: "above" | "below";
}

export interface GETResponse {
  alerts: AlertRule[];
  error?: string;
}

export interface POSTResponse {
  alert?: AlertRule;
  error?: string;
}

export interface PUTResponse {
  success: boolean;
  error?: string;
}

export interface DELETEResponse {
  success: boolean;
  dismissed?: string[];
  error?: string;
}

export function validateAlertPayload(body: unknown): AlertPayload | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as Record<string, unknown>;
  const commodity = b.commodity as string;
  const region = b.region as string;
  const horizonYear = Number(b.horizonYear);
  const lowerThreshold = b.lowerThreshold ? Number(b.lowerThreshold) : null;
  const upperThreshold = b.upperThreshold ? Number(b.upperThreshold) : null;
  const direction = b.direction as "above" | "below";

  const commodityId = commodity as CommodityId;
  const regionId = region as RegionId;

  if (!VALID_COMMODITIES.includes(commodityId)) return null;
  if (!VALID_REGIONS.includes(regionId)) return null;
  if (!horizonYear || horizonYear < 1 || horizonYear > 10) return null;
  if (!direction || !["above", "below"].includes(direction)) return null;

  return { commodity: commodityId, region: regionId, horizonYear, lowerThreshold, upperThreshold, direction };
}

export async function handleAlerts(method: string, context: { userId: string | null }, body: any): Promise<{ alerts?: AlertRule[]; error?: string; alert?: AlertRule; success?: boolean; dismissed?: string[] }> {
  const userId = context.userId;
  const supabase = await createClient();

  if (method === "GET") {
    const { data, error } = await supabase
      .from("alert_rules")
      .select("*")
      .eq("dismissed", false)
      .order("created_at", { ascending: false });
    
    if (error) return { error: error.message };
    return { alerts: data as unknown as AlertRule[] };
  }

  if (method === "POST") {
    const payload = validateAlertPayload(body);
    if (!payload) return { error: "Invalid alert payload" };
    
    const { data, error } = await supabase
      .from("alert_rules")
      .insert([
        {
          user_id: userId ?? null,
          commodity: payload.commodity,
          region: payload.region,
          lower_threshold: payload.lowerThreshold,
          upper_threshold: payload.upperThreshold,
          horizon_year: payload.horizonYear,
          direction: payload.direction,
          created_at: new Date().toISOString(),
          dismissed: false,
        },
      ])
      .select()
      .single();
    
    if (error) return { error: error.message };
    return { alert: data as unknown as AlertRule };
  }

  if (method === "PUT") {
    const { data } = await supabase
      .from("alert_rules")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    
    if (data?.id) {
      const { error: updError } = await supabase
        .from("alert_rules")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", data.id);
      if (updError) return { error: updError.message };
    } else {
      return handleAlerts("POST", context, body);
    }
    return { success: true };
  }

  if (method === "DELETE") {
    const ruleId = body?.ruleId;
    if (!ruleId) return { error: "ruleId required" };
    
    const { error } = await supabase
      .from("alert_rules")
      .update({ dismissed: true })
      .eq("id", ruleId);
    
    if (error) return { error: error.message };
    return { success: true, dismissed: [ruleId] };
  }

  return { error: "Method not allowed" };
}