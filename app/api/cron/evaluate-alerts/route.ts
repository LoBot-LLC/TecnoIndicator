import { evaluateAllAlerts } from "../../../../lib/api/handlers/alerts";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

/**
 * Invoked by the Vercel cron configured in vercel.json (every 15 minutes).
 * Evaluates ALL active alerts against the current forecast bands. When
 * CRON_SECRET is set, requires a matching Authorization: Bearer or
 * x-cron-secret header — mirroring app/api/cron/curate-factors.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = request.headers.get("authorization") ?? "";
    const bearer = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
    const header = request.headers.get("x-cron-secret")?.trim() ?? "";
    if (bearer !== secret && header !== secret) {
      return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }
  try {
    const result = await evaluateAllAlerts();
    return Response.json(result);
  } catch (e) {
    console.error("Cron evaluate-alerts error:", String(e));
    return Response.json({ success: false, error: "evaluate-alerts failed" }, { status: 500 });
  }
}

/** Vercel crons issue GET requests; treat them the same as POST. */
export async function GET(request: Request): Promise<Response> {
  return POST(request);
}
