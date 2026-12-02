import { alertsConfigured, emailConfigured } from "../supabase/admin";
import { initialAlertsSnapshot, readAlerts, verifiedAlertContext } from "./store";
import { AlertValidationError, isSameOrigin, isUuid, parseAlertInput } from "./validation";

export const privateHeaders = { "Cache-Control": "private, no-store", Vary: "Cookie", Pragma: "no-cache" };
export function alertJson(body: unknown, status = 200) { return Response.json(body, { status, headers: privateHeaders }); }
export async function alertBody(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new AlertValidationError("invalid_alert");
  if (Number(req.headers.get("content-length")) > 8192) throw new AlertValidationError("invalid_alert");
  if (!req.body) throw new AlertValidationError("invalid_alert");
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let text = "";
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        throw new AlertValidationError("invalid_alert");
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } finally { reader.releaseLock(); }
  try { return JSON.parse(text); } catch { throw new AlertValidationError("invalid_alert"); }
}

// The small dependency boundary lets tests exercise auth/CSRF/failure paths without a live project.
export function createAlertsHandler(deps = {
  configured: alertsConfigured, emailConfigured, context: verifiedAlertContext,
  snapshot: initialAlertsSnapshot, read: readAlerts,
}) {
  return async function handle(req: Request, id?: string, event = false): Promise<Response> {
    if (req.method === "GET" && !id) return alertJson(await deps.snapshot());
    if (!isSameOrigin(req)) return alertJson({ error: "forbidden" }, 403);
    if (!deps.configured()) return alertJson({ error: "alerts_unavailable" }, 503);
    if (id && !isUuid(id)) return alertJson({ error: "invalid_alert" }, 400);
    try {
      const context = await deps.context();
      if (!context) return alertJson({ error: "sign_in_required" }, 401);
      const { client, user } = context;
      if (event && id && req.method === "PATCH") {
        // Acknowledge only; never accept arbitrary changes to event/outbox columns.
        const result = await client.from("price_alert_events").update({ read_at: new Date().toISOString() })
          .eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) return alertJson({ error: "not_found" }, 404);
      } else if (!event && id && req.method === "DELETE") {
        const result = await client.from("price_alerts").delete().eq("id", id).eq("user_id", user.id).select("id").maybeSingle();
        if (result.error) throw result.error;
        if (!result.data) return alertJson({ error: "not_found" }, 404);
      } else if (!event && ((req.method === "POST" && !id) || (req.method === "PATCH" && id))) {
        const body = await alertBody(req);
        const toggle = id && body && typeof body === "object" && Object.keys(body).length === 1 &&
          "enabled" in body && typeof body.enabled === "boolean";
        const input = toggle ? { enabled: (body as { enabled: boolean }).enabled } : parseAlertInput(body);
        if ("email_enabled" in input && input.email_enabled && !deps.emailConfigured()) return alertJson({ error: "email_unavailable" }, 503);
        const query = id
          ? client.from("price_alerts").update(input).eq("id", id).eq("user_id", user.id)
          : client.from("price_alerts").insert(input); // user_id is auth.uid() in Postgres.
        const result = await query.select("id").maybeSingle();
        if (result.error) {
          if (result.error.code === "23514") return alertJson({ error: result.error.message.includes("alert_limit") ? "alert_limit" : "invalid_alert" }, 400);
          throw result.error;
        }
        if (!result.data) return alertJson({ error: "not_found" }, 404);
      } else return alertJson({ error: "method_not_allowed" }, 405);
      return alertJson(await deps.read(context));
    } catch (error) {
      if (error instanceof AlertValidationError) return alertJson({ error: "invalid_alert" }, 400);
      // Never expose database messages, recipients, cookies or service credentials.
      return alertJson({ error: "alerts_unavailable" }, 503);
    }
  };
}
export const handleAlerts = createAlertsHandler();
