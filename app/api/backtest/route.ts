import {
  parseBacktestQuery,
  runBacktestRequest,
} from "../../../lib/api/handlers/backtest";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 60;

function errorResponse(
  status: number,
  code: string,
  message: string,
  field?: string,
): Response {
  return Response.json(
    { ok: false, error: { code, message, ...(field ? { field } : {}) } },
    { status },
  );
}

function wantsCsv(source: Record<string, unknown>, searchParams: URLSearchParams): boolean {
  const bodyFormat = typeof source.format === "string" ? source.format.toLowerCase() : "";
  const queryFormat = (searchParams.get("format") ?? "").toLowerCase();
  return bodyFormat === "csv" || queryFormat === "csv";
}

function wantsCsvIncluded(
  source: Record<string, unknown>,
  searchParams: URLSearchParams,
): boolean {
  if (source.includeCsv === true || source.includeCsv === "true") return true;
  return (searchParams.get("includeCsv") ?? "").toLowerCase() === "true";
}

async function execute(
  raw: unknown,
  source: Record<string, unknown>,
  searchParams: URLSearchParams,
): Promise<Response> {
  const outcome = await runBacktestRequest(raw);
  if (!outcome.ok) {
    return Response.json({ ok: false, error: outcome.error }, { status: outcome.status });
  }

  if (wantsCsv(source, searchParams)) {
    return new Response(outcome.csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="backtest.csv"',
      },
    });
  }

  const payload: Record<string, unknown> = {
    ok: true,
    result: outcome.result,
    dataSource: outcome.dataSource,
    count: outcome.result.timeline.length,
  };
  if (wantsCsvIncluded(source, searchParams)) {
    payload.csv = outcome.csv;
  }
  return Response.json(payload);
}

/** POST /api/backtest — run a backtest from a JSON body. */
export async function POST(request: Request): Promise<Response> {
  try {
    const searchParams = new URL(request.url, "http://localhost").searchParams;
    const text = await request.text();
    let raw: unknown = {};
    if (text.trim() !== "") {
      try {
        raw = JSON.parse(text);
      } catch {
        return errorResponse(400, "invalid_json", "Request body must be valid JSON");
      }
    }
    const source =
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return await execute(raw, source, searchParams);
  } catch (e) {
    console.error("POST /api/backtest error:", e);
    return errorResponse(500, "backtest_failed", "Failed to run backtest");
  }
}

/** GET /api/backtest?commodity=...&region=...&strategy=... — query-param run. */
export async function GET(request: Request): Promise<Response> {
  try {
    const searchParams = new URL(request.url, "http://localhost").searchParams;
    const raw = parseBacktestQuery(searchParams);
    const source =
      typeof raw === "object" && raw !== null && !Array.isArray(raw)
        ? (raw as Record<string, unknown>)
        : {};
    return await execute(raw, source, searchParams);
  } catch (e) {
    console.error("GET /api/backtest error:", e);
    return errorResponse(500, "backtest_failed", "Failed to run backtest");
  }
}
