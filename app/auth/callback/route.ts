import { NextResponse } from "next/server";
import { createClient } from "../../../lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  let success = false;
  if (code) {
    try {
      const client = await createClient();
      if (client) success = !(await client.auth.exchangeCodeForSession(code)).error;
    } catch { /* Show a generic retry message on the main page. */ }
  }
  const origin = process.env.NEXT_PUBLIC_SITE_URL ? new URL(process.env.NEXT_PUBLIC_SITE_URL).origin : new URL(request.url).origin;
  const response = NextResponse.redirect(`${origin}/${success ? "" : "?alert_auth=failed"}#alerts`, 303);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
