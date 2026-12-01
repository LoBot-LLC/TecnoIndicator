import { NextResponse } from "next/server";
import { handleAlerts } from "../../../lib/api/handlers/alerts";
import { createClient } from "../../../src/lib/supabase";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(_request: Request): Promise<Response> {
  const userId = await getUserId();
  const { alerts, error } = await handleAlerts("GET", { userId }, {});
  if (error) {
    return NextResponse.json({ error }, { status: 500 });
  }
  return NextResponse.json({ alerts });
}

export async function POST(request: Request): Promise<Response> {
  const body = await request.json();
  const { alert, error } = await handleAlerts("POST", { userId: await getUserId() }, body);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }
  return NextResponse.json({ success: true, alert });
}

export async function PUT(request: Request): Promise<Response> {
  const body = await request.json();
  const { alert, error } = await handleAlerts("PUT", { userId: await getUserId() }, body);
  if (error) {
    return NextResponse.json({ error }, { status: 400 });
  }
  return NextResponse.json({ success: true, alert });
}

export async function DELETE(request: Request): Promise<Response> {
  const body = await request.json();
  const { success, dismissed, error } = await handleAlerts("DELETE", { userId: await getUserId() }, body);
  if (!success) {
    return NextResponse.json({ error }, { status: 500 });
  }
  return NextResponse.json({ success, dismissed });
}

async function getUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data?.user?.id ?? null;
}
