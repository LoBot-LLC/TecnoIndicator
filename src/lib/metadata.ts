import type { Metadata } from "next";

/**
 * Central metadata generator (used by the root layout and per-route
 * server layouts). Every indexable route gets a unique <title>, meta
 * description, canonical URL, Open Graph and Twitter card from one
 * place. Social images come from the `opengraph-image` /
 * `twitter-image` file conventions (see `app/_og/og-image.tsx`), so
 * `openGraph.images` / `twitter.images` are intentionally omitted —
 * Next injects the generated images automatically.
 *
 * Note: the dashboard routes themselves (`/` and `/region/[regionId]`)
 * are client components, which cannot export metadata. Per-route
 * metadata therefore lives in server layouts (`app/layout.tsx`,
 * `app/region/[regionId]/layout.tsx`) via `generateMetadata`.
 */
export const SITE_URL = "https://tecnoindicator.vercel.app";
export const SITE_NAME = "TecnoIndicator";
export const SITE_TITLE = "TecnoIndicator — Oil, Electricity & Water Price Forecasts";
export const SITE_DESCRIPTION =
  "Real-time 10-year forecasts for global oil, electricity & water prices. Interactive scenarios, key drivers and exportable analytics.";

export interface PageMetadataInput {
  /** Page title. On routes under the root layout the `%s | TecnoIndicator` template is applied. */
  title: string;
  description: string;
  /** Canonical path (relative to SITE_URL). Omit for non-canonical pages such as the 404. */
  path?: string;
  /** Full social title when it should differ from the document title. */
  ogTitle?: string;
  keywords?: string[];
}

export function buildMetadata({ title, description, path, ogTitle, keywords }: PageMetadataInput): Metadata {
  const socialTitle = ogTitle ?? title;
  return {
    title,
    description,
    keywords,
    applicationName: SITE_NAME,
    authors: [{ name: "LoBot LLC", url: "https://github.com/LoBot-LLC" }],
    creator: "LoBot LLC",
    publisher: "LoBot LLC",
    category: "FinanceApplication",
    ...(path ? { alternates: { canonical: path } } : {}),
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: socialTitle,
      description,
      url: path,
      locale: "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: socialTitle,
      description,
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
  };
}

/** Root metadata: absolute base + title template, plus the home defaults. */
export function rootMetadata(): Metadata {
  return {
    metadataBase: new URL(SITE_URL),
    ...buildMetadata({
      title: SITE_TITLE,
      description: SITE_DESCRIPTION,
      path: "/",
      keywords: [
        "oil price forecast",
        "electricity price forecast",
        "water price forecast",
        "commodity forecast",
        "energy analytics",
        "TecnoIndicator",
      ],
    }),
    title: {
      default: SITE_TITLE,
      template: `%s | ${SITE_NAME}`,
    },
  };
}
