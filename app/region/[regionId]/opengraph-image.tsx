import { OG_SIZE, renderOgImage } from "../../_og/og-image";
import { REGIONS } from "../../../src/lib/model";

export const alt = "Regional oil, electricity & water forecasts | TecnoIndicator";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ regionId: string }> }) {
  const { regionId } = await params;
  const region = REGIONS.find((r) => r.id === regionId);
  if (!region) {
    return renderOgImage(
      "TecnoIndicator",
      "Real-time 10-year forecasts for global oil, electricity & water prices.",
    );
  }
  return renderOgImage(`${region.name} Forecasts`, region.blurb);
}
