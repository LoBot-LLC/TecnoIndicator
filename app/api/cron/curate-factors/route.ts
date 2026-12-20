import { handleCurateFactorsCron } from "../../../../lib/api/handlers/cron-curate-factors";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Invoked by the nightly cron scheduler (Netlify scheduled functions / Cloudflare Cron Trigger). */
export async function GET(request: Request): Promise<Response> {
  return handleCurateFactorsCron(request);
}
