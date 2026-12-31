import { ingestAllPriceHistory } from "../../../../lib/api/handlers/price-history-ingest";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const maxDuration = 300;

/**
 * Invoked by the Vercel cron configured in vercel.json (daily at 04:00 UTC).
 * Fetches historical monthly series for oil / electricity / water across all
 * regions and upserts them into public.price_history.
 */
export async function POST(): Promise<Response> {
  try {
    const result = await ingestAllPriceHistory();
    return Response.json(result);
  } catch (e) {
    console.error("Cron ingest-prices error:", String(e));
    return Response.json({ success: false, error: "ingest-prices failed" }, { status: 500 });
  }
}

/** Vercel crons issue GET requests; treat them the same as POST. */
export async function GET(): Promise<Response> {
  return POST();
}
