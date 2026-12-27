import { OG_SIZE, renderOgImage } from "./_og/og-image";
import { SITE_DESCRIPTION } from "../src/lib/metadata";

export const alt = "TecnoIndicator — Oil, Electricity & Water Price Forecasts";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return renderOgImage("TecnoIndicator", SITE_DESCRIPTION);
}
