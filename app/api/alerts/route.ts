import { listAlerts, createAlert, deleteAlert, AlertValidationError } from "../../../lib/api/handlers/alerts";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function err(status: number, code: string, message: string, param?: string): Response {
  return Response.json({ error: { code, message, ...(param ? { param } : {}) } }, { status });
}

/** GET /api/alerts?user_key= — list alerts + recent events for the user. */
export async function GET(request: Request): Promise<Response> {
  try {
    const userKey = new URL(request.url, "http://localhost").searchParams.get("user_key")?.trim() ?? "";
    if (!userKey) return err(400, "INVALID_PARAM", "user_key is required", "user_key");
    const { alerts, events } = await listAlerts(userKey);
    return Response.json({ alerts, events });
  } catch (e) {
    console.error("GET /api/alerts error:", String(e));
    return err(500, "INTERNAL", "Failed to list alerts");
  }
}

/** POST /api/alerts — create a validated alert. */
export async function POST(request: Request): Promise<Response> {
  try {
    const body = await request.json().catch(() => null);
    const alert = await createAlert(body);
    return Response.json({ alert }, { status: 201 });
  } catch (e) {
    if (e instanceof AlertValidationError) {
      if (e.field === "supabase") return Response.json({ ok: true, reason: "supabase_not_configured" }, { status: 200 });
      return err(400, "INVALID_PARAM", e.message, e.field);
    }
    if (e instanceof Error) {
      console.error("POST /api/alerts error:", e.message);
      return err(500, "INTERNAL", e.message);
    }
    console.error("POST /api/alerts error:", String(e));
    return err(500, "INTERNAL", "Failed to create alert");
  }
}

/** DELETE /api/alerts?id=&user_key= — delete one of the user's alerts. */
export async function DELETE(request: Request): Promise<Response> {
  try {
    const sp = new URL(request.url, "http://localhost").searchParams;
    const id = sp.get("id")?.trim() ?? "";
    const userKey = sp.get("user_key")?.trim() ?? "";
    if (!id || !userKey) return err(400, "INVALID_PARAM", "id and user_key are required");
    const deleted = await deleteAlert(id, userKey);
    return Response.json({ ok: deleted });
  } catch (e) {
    console.error("DELETE /api/alerts error:", String(e));
    return err(500, "INTERNAL", "Failed to delete alert");
  }
}
