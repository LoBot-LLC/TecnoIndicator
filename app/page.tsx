import Dashboard from "../src/components/Dashboard";
import { initialAlertsSnapshot } from "../lib/alerts/store";

// User-specific rules/history must never be placed in a public page cache.
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  return <Dashboard initialAlerts={await initialAlertsSnapshot()} />;
}
