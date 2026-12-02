import { timingSafeEqual } from "node:crypto";
import { evaluateSavedAlerts, deliverAlertEmails } from "./service";
import { alertsConfigured } from "../supabase/admin";
import { alertJson } from "./handlers";

export function authorizedCron(request: Request, secret = process.env.CRON_SECRET): boolean {
  if (!secret) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
export function createAlertsCron(deps = { configured: alertsConfigured, evaluate: evaluateSavedAlerts, deliver: deliverAlertEmails }) {
  return async (request: Request): Promise<Response> => {
    if (!authorizedCron(request)) return alertJson({ error: "unauthorized" }, 401);
    if (!deps.configured()) return alertJson({ error: "alerts_unavailable" }, 503);
    try {
      const evaluation = await deps.evaluate({ budgetMs: 35_000 });
      const email = await deps.deliver();
      const success = evaluation.errors === 0 && email.failed === 0;
      return alertJson({ success, evaluation, email }, success ? 200 : 503);
    } catch { return alertJson({ error: "alerts_unavailable" }, 503); }
  };
}
export const handleAlertsCron = createAlertsCron();
