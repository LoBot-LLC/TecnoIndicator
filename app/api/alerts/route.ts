import { handleAlerts } from "../../../lib/alerts/handlers";
export const dynamic = "force-dynamic";
export async function GET(request: Request) { return handleAlerts(request); }
export async function POST(request: Request) { return handleAlerts(request); }
