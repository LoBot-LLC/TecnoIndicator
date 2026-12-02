import { handleAlerts } from "../../../../../lib/alerts/handlers";
export const dynamic = "force-dynamic";
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  return handleAlerts(request, (await context.params).id, true);
}
