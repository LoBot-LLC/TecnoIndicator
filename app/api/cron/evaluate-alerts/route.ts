import { evaluateAllAlerts } from "../../../../lib/api/handlers/alerts";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

/**
 * Invoked by the Vercel cron configured in vercel.json (daily).
 * Evaluates ALL active alerts against the current forecast bands.
 */
export async function POST(): Promise<Response> {
  try {
    const result = await evaluateAllAlerts();
    return Response.json(result);
  } catch (e) {
    console.error("Cron evaluate-alerts error:", String(e));
    return Response.json({ success: false, error: "evaluate-alerts failed" }, { status: 500 });
  }
}

/** Vercel crons issue GET requests; treat them the same as POST. */
export async function GET(): Promise<Response> {
  return POST();
}
