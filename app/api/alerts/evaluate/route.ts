import { evaluateAlerts } from "../../../../lib/api/handlers/alerts";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * POST /api/alerts/evaluate?user_key= — evaluates the user's active alerts
 * against the current forecast bands. Graceful no-op without Supabase env vars.
 */
export async function POST(request: Request): Promise<Response> {
  try {
    const userKey = new URL(request.url, "http://localhost").searchParams.get("user_key")?.trim() ?? "";
    if (!userKey) {
      return Response.json({ error: { code: "INVALID_PARAM", message: "user_key is required", param: "user_key" } }, { status: 400 });
    }
    const result = await evaluateAlerts(userKey);
    return Response.json(result);
  } catch (e) {
    console.error("POST /api/alerts/evaluate error:", String(e));
    return Response.json({ ok: true, checked: 0, triggered: [], reason: "internal_error" });
  }
}
