import { alertsConfigured } from "../supabase/admin";
import { verifiedAlertContext } from "./store";
import { evaluateSavedAlerts } from "./service";
import { handleForecast } from "../api/handlers/forecast";

/**
 * Public forecasts retain their existing envelope and cache contract. Cookie
 * requests are private, even on cache hits/304, and evaluate only that owner.
 */
export function createForecastAlertHandler(deps = {
  forecast: handleForecast, configured: alertsConfigured, context: verifiedAlertContext, evaluate: evaluateSavedAlerts,
}) {
  return async (request: Request): Promise<Response> => {
    const response = await deps.forecast(request);
    if (!deps.configured() || !request.headers.get("cookie")) return response;
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Vary", "Cookie");
    if (!(response.ok || response.status === 304)) return response;
    try {
      const context = await deps.context();
      if (context) {
        const region = new URL(request.url).searchParams.get("region")?.toLowerCase() || "global";
        const result = await deps.evaluate({ userId: context.user.id, region });
        response.headers.set("X-Alert-Evaluation", result.errors ? "unavailable" : result.deferred ? "deferred" : "complete");
      }
    } catch {
      // Alert/database outages must never break the forecasting API.
      response.headers.set("X-Alert-Evaluation", "unavailable");
    }
    return response;
  };
}
export const handleForecastWithAlerts = createForecastAlertHandler();
