import type { Metadata } from "next";
import type { ReactNode } from "react";
import { buildMetadata, SITE_NAME } from "../../../src/lib/metadata";
import { REGIONS } from "../../../src/lib/model";

/**
 * Per-region metadata. The region page itself is a client component
 * (Chart.js + hooks), so metadata is generated here in the server
 * layout via `generateMetadata` and merged over the root defaults.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ regionId: string }>;
}): Promise<Metadata> {
  const { regionId } = await params;
  const region = REGIONS.find((r) => r.id === regionId);

  if (!region) {
    return buildMetadata({
      title: "Region not found",
      description: `The requested TecnoIndicator region could not be found. Explore 10-year oil, electricity and water forecasts for the global average and five world regions instead.`,
      path: `/region/${regionId}`,
    });
  }

  const title = `${region.name} Forecasts`;
  return buildMetadata({
    title,
    ogTitle: `${region.name} — Oil, Electricity & Water Forecasts | ${SITE_NAME}`,
    description: `${region.blurb} 10-year ${region.name} forecasts for Brent crude oil, electricity and water — scenario bands, key drivers, regional evaluation and exportable analytics.`,
    path: `/region/${region.id}`,
    keywords: [
      `${region.name} oil price forecast`,
      `${region.name} electricity prices`,
      `${region.name} water prices`,
      "regional forecast",
      "TecnoIndicator",
    ],
  });
}

export default function RegionLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
