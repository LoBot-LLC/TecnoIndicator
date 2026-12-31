import {
  BACKTEST_COMMODITIES,
  BACKTEST_REGIONS,
  getHistorySeries,
  parseHistoryQuery,
} from "../../../lib/api/handlers/backtest";
import type { CommodityId, RegionId } from "../../../src/lib/backtest/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

function validationError(message: string): Response {
  return Response.json(
    { ok: false, error: { code: "validation_error", message } },
    { status: 400 },
  );
}

/** GET /api/history?commodity=&region=&from=&to= — monthly historical series. */
export async function GET(request: Request): Promise<Response> {
  try {
    const searchParams = new URL(request.url, "http://localhost").searchParams;
    const raw = parseHistoryQuery(searchParams);
    const commodity = raw.commodity;
    const region = raw.region ?? "global";

    if (
      typeof commodity !== "string" ||
      !(BACKTEST_COMMODITIES as readonly string[]).includes(commodity)
    ) {
      return validationError(
        `commodity must be one of ${BACKTEST_COMMODITIES.join(", ")}`,
      );
    }
    if (
      typeof region !== "string" ||
      !(BACKTEST_REGIONS as readonly string[]).includes(region)
    ) {
      return validationError(
        `region must be one of ${BACKTEST_REGIONS.join(", ")}`,
      );
    }

    const from = typeof raw.from === "string" ? raw.from : undefined;
    const to = typeof raw.to === "string" ? raw.to : undefined;

    const series = await getHistorySeries({
      commodity: commodity as CommodityId,
      region: region as RegionId,
      from,
      to,
    });
    return Response.json({ ok: true, ...series });
  } catch (e) {
    console.error("GET /api/history error:", e);
    return Response.json(
      {
        ok: false,
        error: { code: "history_failed", message: "Failed to load history series" },
      },
      { status: 500 },
    );
  }
}
