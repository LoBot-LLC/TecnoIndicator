import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { CurrencyProvider } from "../src/context/CurrencyContext";
import { ThemeProvider } from "../src/context/ThemeContext";
import { UnitProvider } from "../src/context/UnitContext";
import { FontProvider } from "../src/context/FontContext";
import { LanguageProvider } from "../src/i18n/LanguageContext";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "TecnoIndicator — Oil, Electricity & Water Price Forecasts",
  description:
    "TecnoIndicator — real-time 10-year forecasts for global oil, electricity & water prices. Interactive scenarios, key drivers and exportable analytics.",
  applicationName: "TecnoIndicator",
  openGraph: {
    title: "TecnoIndicator — Oil, Electricity & Water Price Forecasts",
    description:
      "Real-time 10-year forecasts for global oil, electricity & water prices. Interactive scenarios, key drivers and exportable analytics.",
    type: "website",
  },
};

/** Organization structured data for rich search results (knowledge panel, logos). */
const ORGANIZATION_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: "TecnoIndicator",
  url: "https://tecnoindicator.vercel.app",
  logo: "https://tecnoindicator.vercel.app/favicon.ico",
  sameAs: [
    "https://github.com/ilovecheesez/tecnoindicator",
  ],
};

/** Website structured data for rich search results. */
const WEBSITE_SCHEMA = {
  "@context": "https://schema.org",
  "@type": "Website",
  name: "TecnoIndicator",
  url: "https://tecnoindicator.vercel.app",
  description:
    "TecnoIndicator — real-time 10-year forecasts for global oil, electricity & water prices. Interactive scenarios, key drivers and exportable analytics.",
  inLanguage: "en-US",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4faf9" },
    { media: "(prefers-color-scheme: dark)", color: "#04060b" },
  ],
};

const FAVICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23060a13'/%3E%3Cpath d='M6 20 L11 13 L16 18 L21 9 L26 12' stroke='%232dd4bf' stroke-width='2.5' fill='none' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "(function(){try{var m=localStorage.getItem('tecno.theme')||'system';var d=m==='dark'||(m!=='light'&&window.matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){document.documentElement.classList.add('dark');}})();",
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ORGANIZATION_SCHEMA).replace(/</g, "\\u003c") }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE_SCHEMA).replace(/</g, "\\u003c") }}
        />
        <link rel="icon" href={FAVICON} />
      </head>
      <body className="relative min-h-screen antialiased">
        {/* Signal Horizon atmosphere stage (all layers sit UNDER content):
            atmosphere(0) → reading-layer(2) → vignette/grain(1,2) → main(10) */}
        <div className="atmosphere" aria-hidden="true">
          <div className="reading-layer" aria-hidden="true">
            <div className="reading-layer__base" />
            <div className="reading-layer__column" />
            <div className="reading-layer__edge" />
          </div>
        </div>
        <div className="vignette" aria-hidden="true" />
        <div className="grain" aria-hidden="true" />
        <ThemeProvider>
          <CurrencyProvider>
            <FontProvider>
              <UnitProvider>
                <LanguageProvider>
                  <div className="relative z-10">{children}</div>
                </LanguageProvider>
              </UnitProvider>
            </FontProvider>
          </CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
