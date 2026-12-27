import { ImageResponse } from "next/og";

/**
 * Shared Open Graph / Twitter card renderer (Signal Horizon deep-space
 * palette). Used by the `opengraph-image` / `twitter-image` file
 * conventions in the root and region segments.
 */
export const OG_SIZE = { width: 1200, height: 630 } as const;

export function renderOgImage(title: string, subtitle: string) {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          backgroundColor: "#04060b",
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {/* Atmosphere glows (solid translucent discs — Satori-safe) */}
        <div
          style={{
            position: "absolute",
            top: "-220px",
            left: "55%",
            width: "720px",
            height: "720px",
            borderRadius: "50%",
            backgroundColor: "rgba(45, 212, 191, 0.22)",
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-280px",
            right: "-120px",
            width: "620px",
            height: "620px",
            borderRadius: "50%",
            backgroundColor: "rgba(34, 211, 238, 0.14)",
            display: "flex",
          }}
        />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            color: "#2dd4bf",
            fontSize: "26px",
            fontWeight: 600,
            letterSpacing: "6px",
            textTransform: "uppercase",
          }}
        >
          TecnoIndicator
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "28px",
            color: "#f6fbfa",
            fontSize: "76px",
            fontWeight: 700,
            lineHeight: 1.05,
            letterSpacing: "-1px",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "26px",
            color: "#a9c5c8",
            fontSize: "34px",
            lineHeight: 1.35,
            maxWidth: "880px",
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: "44px",
            color: "#5eead4",
            fontSize: "24px",
            fontWeight: 600,
            letterSpacing: "3px",
            textTransform: "uppercase",
          }}
        >
          Oil · Electricity · Water — 10-year forecasts
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
