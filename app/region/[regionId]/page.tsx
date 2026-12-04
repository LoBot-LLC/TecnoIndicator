"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Legend,
  LinearScale,
  Tooltip,
  type ChartConfiguration,
  type Plugin,
} from "chart.js";
import {
  COMMODITIES,
  downloadFile,
  hexToRgba,
  regionById,
  type CommodityId,
  type Factor,
} from "@/lib/model";
import { buildRegionalMarkdown } from "@/lib/markdown";
import { localizeRegion } from "@/i18n/regionText";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { withLang } from "@/i18n/withLang";
import type { TranslationKey } from "@/i18n/dictionaries";
import {
  buildRegionalForecastCSV,
  buildRegionalForecastMarkdownTable,
  forecastToEvaluation,
  resolveContinentId,
  type ContinentId,
  type RegionalForecastPoint,
} from "@/lib/regionDetail";

// Chart.js elements must be registered before the instance is created. This
// module is client-only, but guard anyway so unit/type tooling can import it.
if (typeof window !== "undefined") {
  Chart.register(BarController, BarElement, CategoryScale, Legend, LinearScale, Tooltip);
}

const MAX_AI_FACTORS = 8;

const COMMODITY_LABEL_KEYS: Record<CommodityId, TranslationKey> = {
  oil: "regionalEvaluation.commodity.oil",
  electricity: "regionalEvaluation.commodity.electricity",
  water: "regionalEvaluation.commodity.water",
};

type AnalyticsMetric =
  | "fuelLevy"
  | "electricityTariffAdjustmentIndex"
  | "waterScarcityAdjustedPriceIndex";

interface AnalyticsSnapshot {
  fuelLevy: number;
  electricityTariffAdjustmentIndex: number;
  waterScarcityAdjustedPriceIndex: number;
  dataSource?: string;
  timestamp?: string;
  isLive?: boolean;
}

const ANALYTICS_TILES: ReadonlyArray<{
  field: AnalyticsMetric;
  label: TranslationKey;
  hint: TranslationKey;
}> = [
  { field: "fuelLevy", label: "marketIndex.fuelLabel", hint: "marketIndex.fuelHint" },
  {
    field: "electricityTariffAdjustmentIndex",
    label: "marketIndex.powerLabel",
    hint: "marketIndex.powerHint",
  },
  {
    field: "waterScarcityAdjustedPriceIndex",
    label: "marketIndex.waterLabel",
    hint: "marketIndex.waterHint",
  },
];

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object"
    ? (value as Record<string, unknown>)
    : {};
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function parseBand(value: unknown): RegionalForecastPoint["oil"] {
  const band = asRecord(value);
  return { avg: asNumber(band.avg), min: asNumber(band.min), max: asNumber(band.max) };
}

function parseFactors(raw: unknown): Factor[] {
  const payload = asRecord(raw);
  if (!Array.isArray(payload.factors)) {
    throw new Error("Invalid factors response");
  }
  return payload.factors as Factor[];
}

function parseAnalytics(raw: unknown): AnalyticsSnapshot {
  const payload = asRecord(raw);
  const fuelLevy = payload.fuelLevy;
  const electricity = payload.electricityTariffAdjustmentIndex;
  const water = payload.waterScarcityAdjustedPriceIndex;
  if (
    typeof fuelLevy !== "number" ||
    typeof electricity !== "number" ||
    typeof water !== "number" ||
    !Number.isFinite(fuelLevy) ||
    !Number.isFinite(electricity) ||
    !Number.isFinite(water)
  ) {
    throw new Error("Invalid analytics response");
  }
  return {
    fuelLevy,
    electricityTariffAdjustmentIndex: electricity,
    waterScarcityAdjustedPriceIndex: water,
    dataSource: typeof payload.dataSource === "string" ? payload.dataSource : undefined,
    timestamp: typeof payload.timestamp === "string" ? payload.timestamp : undefined,
    isLive: typeof payload.isLive === "boolean" ? payload.isLive : undefined,
  };
}

function parseForecast(raw: unknown): RegionalForecastPoint[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("Invalid forecast response");
  }
  const points: RegionalForecastPoint[] = [];
  for (const value of raw) {
    const point = asRecord(value);
    const year = asNumber(point.year);
    if (year === 0) continue;
    points.push({
      region: typeof point.region === "string" ? point.region : undefined,
      year,
      label: typeof point.label === "string" ? point.label : String(year),
      oil: parseBand(point.oil),
      electricity: parseBand(point.electricity),
      water: parseBand(point.water),
    });
  }
  if (points.length === 0) {
    throw new Error("Invalid forecast response");
  }
  return points;
}

async function fetchJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal, cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status} ${response.statusText})`.trim());
  }
  return response.json();
}

function regionUrl(path: string, regionId: ContinentId): string {
  return `${path}?region=${encodeURIComponent(regionId)}`;
}

/** Paints the panel colour behind the bars so PNG exports are opaque. */
function panelBackgroundPlugin(isDark: boolean): Plugin<"bar"> {
  return {
    id: "regionPanelBackground",
    beforeDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.fillStyle = isDark ? "#0a1122" : "#ffffff";
      ctx.fillRect(0, 0, chart.width, chart.height);
      ctx.restore();
    },
  };
}

function formatIndex(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

export default function RegionDetailPage() {
  const params = useParams<{ regionId?: string | string[] }>();
  const regionId = resolveContinentId(params?.regionId);
  const { theme } = useTheme();
  const { t, language } = useLanguage();

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart<"bar", number[], string> | null>(null);

  const [factors, setFactors] = useState<Factor[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSnapshot | null>(null);
  const [points, setPoints] = useState<RegionalForecastPoint[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartReady, setChartReady] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  useEffect(() => {
    if (!regionId) {
      setLoading(false);
      setError(null);
      setFactors([]);
      setAnalytics(null);
      setPoints(null);
      return;
    }

    const controller = new AbortController();
    let cancelled = false;
    setLoading(true);
    setError(null);
    setFactors([]);
    setAnalytics(null);
    setPoints(null);

    async function load() {
      try {
        const [rawFactors, rawAnalytics, rawForecast] = await Promise.all([
          // Global scope uses /api/dynamic-factors instead of regional endpoints
          regionId === "global"
            ? fetchJson(withLang("/api/dynamic-factors", language), controller.signal)
            : fetchJson(
                withLang(regionUrl("/api/regional-factors", regionId as ContinentId), language),
                controller.signal,
              ),
          // Global analytics endpoint (no region parameter needed)
          regionId === "global"
            ? fetchJson(withLang("/api/analytics", language), controller.signal)
            : fetchJson(
                withLang(regionUrl("/api/regional-analytics", regionId as ContinentId), language),
                controller.signal,
              ),
          // Global forecast endpoint with region=global
          regionId === "global"
            ? fetchJson(
                withLang(
                  `${regionUrl("/api/forecast", language)}&region=global`,
                  controller.signal,
                ),
              )
            : fetchJson(
                withLang(regionUrl("/api/regional-forecast", regionId as ContinentId), language),
                controller.signal,
              ),
        ]);

        if (cancelled) return;
        setFactors(parseFactors(rawFactors));
        setAnalytics(parseAnalytics(rawAnalytics));
        // /api/forecast returns an envelope with `.bands` array; regional endpoint returns a raw array
        setPoints(parseForecast(rawForecast && typeof rawForecast === "object" && !Array.isArray(rawForecast) ? (rawForecast as { bands: unknown[] }).bands : rawForecast));
      } catch (loadError) {
        if (cancelled || controller.signal.aborted) return;
        setError(loadError instanceof Error ? loadError.message : String(loadError));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [regionId, language, retryNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !points || points.length === 0) {
      setChartReady(false);
      return;
    }

    chartRef.current?.destroy();
    chartRef.current = null;
    setChartReady(false);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = theme === "dark";
    const text = isDark ? "#e2e8f0" : "#334155";
    const grid = isDark ? "rgba(148,163,184,0.12)" : "rgba(148,163,184,0.22)";
    const border = isDark ? "#1b2740" : "#e2e8f0";

    const config: ChartConfiguration<"bar", number[], string> = {
      type: "bar",
      data: {
        labels: points.map((point) => String(point.year)),
        datasets: COMMODITIES.map((commodity) => ({
          label: t(COMMODITY_LABEL_KEYS[commodity.id]),
          data: points.map((point) => point[commodity.id].avg),
          backgroundColor: hexToRgba(commodity.color, isDark ? 0.78 : 0.68),
          hoverBackgroundColor: hexToRgba(commodity.color, 0.95),
          borderColor: commodity.color,
          borderWidth: 1,
          borderRadius: 4,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            position: "top",
            labels: { color: text, usePointStyle: true, boxWidth: 10 },
          },
          tooltip: {
            backgroundColor: isDark ? "rgba(10,17,34,0.96)" : "rgba(255,255,255,0.97)",
            titleColor: isDark ? "#f1f5f9" : "#0f172a",
            bodyColor: isDark ? "#e2e8f0" : "#334155",
            borderColor: border,
            borderWidth: 1,
            padding: 10,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { color: border },
            ticks: { color: text },
          },
          y: {
            beginAtZero: false,
            grid: { color: grid },
            border: { color: border },
            ticks: { color: text },
          },
        },
      },
      plugins: [panelBackgroundPlugin(isDark)],
    };

    const chart = new Chart(ctx, config);
    chartRef.current = chart;
    setChartReady(true);

    return () => {
      if (chartRef.current === chart) chartRef.current = null;
      chart.destroy();
    };
  }, [points, theme, language, t]);

  const region = regionId ? localizeRegion(regionById(regionId), language) : null;
  const evaluation = useMemo(
    () => (regionId && points ? forecastToEvaluation(points, regionId) : null),
    [points, regionId],
  );

  const showInvalid = !regionId;

  const retry = () => setRetryNonce((value) => value + 1);

  const exportPng = () => {
    const chart = chartRef.current;
    if (!chart || !chartReady || !regionId) return;
    const link = document.createElement("a");
    link.href = chart.toBase64Image("image/png", 1);
    link.download = `tecnoindicator-region-${regionId}-forecast.png`;
    link.click();
  };

  const exportCsv = () => {
    if (!points || !regionId || !region) return;
    downloadFile(
      `tecnoindicator-region-${regionId}-forecast.csv`,
      buildRegionalForecastCSV(points, region),
      "text/csv;charset=utf-8",
    );
  };

  const exportMarkdown = () => {
    if (!points || !regionId || !evaluation) return;
    const horizonYear = points[points.length - 1]?.year ?? new Date().getFullYear();
    const markdown = [
      buildRegionalMarkdown([evaluation], horizonYear, regionId, { factors }),
      buildRegionalForecastMarkdownTable(points),
    ].join("\n");
    downloadFile(
      `tecnoindicator-region-${regionId}-forecast.md`,
      markdown,
      "text/markdown;charset=utf-8",
    );
  };

  const timestamp = analytics?.timestamp;
  const formattedTimestamp = timestamp
    ? Number.isNaN(new Date(timestamp).getTime())
      ? timestamp
      : new Date(timestamp).toLocaleString(language)
    : null;

  const exportDisabled = !points || loading;
  const pngDisabled = exportDisabled || !chartReady;

  if (showInvalid) {
    return (
      <main className="min-h-screen px-5 py-16 sm:px-8">
        <div
          data-testid="region-error"
          className="mx-auto max-w-2xl rounded-2xl border border-line bg-panel/60 p-8 text-center"
        >
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
            {t("regionalDetail.forecastChart")}
          </p>
          <h1 className="mt-3 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {t("regionalDetail.invalidRegion")}
          </h1>
          <Link
            href="/#correlations"
            className="mt-6 inline-flex rounded-lg border border-teal-400/40 bg-teal-400/10 px-4 py-2 text-sm font-semibold text-teal-600 transition-colors hover:bg-teal-400/20 dark:text-teal-300"
          >
            {t("regionalDetail.backToCorrelations")}
          </Link>
        </div>
      </main>
    );
  }

  const regionName = region?.name ?? "";
  const localizedFactors = factors.slice(0, MAX_AI_FACTORS);

  return (
    <main className="min-h-screen px-5 py-12 sm:px-8 sm:py-16">
      <div className="mx-auto max-w-7xl">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
              <span aria-hidden="true">{region?.flag} </span>
              {t("regionalDetail.forecastChart")}
            </p>
            <h1
              data-testid="region-title"
              className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
            >
              {regionName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-500">
              {region?.blurb}
            </p>
          </div>
          <Link
            href="/#correlations"
            className="text-sm font-semibold text-teal-600 hover:underline dark:text-teal-300"
          >
            {t("regionalDetail.backToCorrelations")}
          </Link>
        </header>

        {loading ? (
          <div
            data-testid="region-loading"
            className="mt-12 rounded-2xl border border-line bg-panel/60 p-10 text-center text-sm text-slate-500 dark:text-slate-400"
            aria-live="polite"
          >
            {t("regionalDetail.loading")}
          </div>
        ) : error ? (
          <div
            data-testid="region-error"
            className="mt-12 rounded-2xl border border-rose-400/30 bg-rose-400/5 p-8 text-center"
            aria-live="polite"
          >
            <p className="text-sm font-semibold text-rose-600 dark:text-rose-300">
              {t("regionalDetail.error")}: {error}
            </p>
            <button
              type="button"
              onClick={retry}
              className="mt-4 rounded-lg border border-line bg-panel/60 px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-teal-400/40 dark:text-slate-200"
            >
              {t("regionalDetail.retry")}
            </button>
          </div>
        ) : (
          <>
            <section className="mt-12" aria-labelledby="region-factors-heading">
              <h2
                id="region-factors-heading"
                className="font-display text-xl font-semibold text-slate-900 dark:text-white"
              >
                {t("regionalDetail.factors")}
              </h2>
              {localizedFactors.length === 0 ? (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  {t("regionalDetail.noFactors")}
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {localizedFactors.map((factor) => (
                    <article
                      key={factor.id}
                      data-testid="region-factor-card"
                      className="rounded-2xl border border-line bg-panel/60 p-4 transition-colors hover:border-line-strong"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full border border-line bg-base/50 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                          {factor.category}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {t("regionalEvaluation.impact", { score: factor.importanceScore })}
                        </span>
                      </div>
                      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                        {factor.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-300">
                          {factor.direction} · {factor.magnitude}
                        </span>
                        {(factor.commodities ?? []).map((id) => {
                          const commodity = COMMODITIES.find((item) => item.id === id);
                          if (!commodity) return null;
                          return (
                            <span
                              key={id}
                              className="rounded-full px-2 py-0.5 text-[9px] font-semibold"
                              style={{
                                backgroundColor: hexToRgba(commodity.color, 0.16),
                                color: commodity.color,
                              }}
                            >
                              {commodity.short}
                            </span>
                          );
                        })}
                      </div>
                      <p className="mt-3 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                        {factor.explanation}
                      </p>
                      {factor.source ? (
                        <div className="mt-3 text-[10px]">
                          {isHttpUrl(factor.source) ? (
                            <a
                              href={factor.source}
                              target="_blank"
                              rel="noreferrer noopener"
                              className="font-semibold text-teal-600 hover:underline dark:text-teal-300"
                            >
                              {t("regionalEvaluation.openSource")}
                            </a>
                          ) : (
                            <span className="text-slate-500 dark:text-slate-500">{factor.source}</span>
                          )}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section
              data-testid="region-analytics"
              className="mt-14 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6"
              aria-labelledby="region-analytics-heading"
            >
              <h2
                id="region-analytics-heading"
                className="font-display text-xl font-semibold text-slate-900 dark:text-white"
              >
                {t("regionalDetail.analytics")}
              </h2>
              {analytics ? (
                <>
                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {ANALYTICS_TILES.map((tile) => (
                      <div
                        key={tile.field}
                        className="rounded-xl border border-line bg-base/40 p-4"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {t(tile.label)}
                        </p>
                        <p className="mt-2 font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                          {formatIndex(analytics[tile.field])}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-500">
                          {t(tile.hint)}
                        </p>
                      </div>
                    ))}
                  </div>
                  {(analytics.dataSource || formattedTimestamp) && (
                    <p className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500 dark:text-slate-500">
                      {analytics.dataSource && (
                        <span>
                          {t("regionalDetail.dataSource")}: {analytics.dataSource}
                        </span>
                      )}
                      {formattedTimestamp && (
                        <span>
                          {t("regionalDetail.updated")}: {formattedTimestamp}
                        </span>
                      )}
                    </p>
                  )}
                </>
              ) : (
                <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
                  {t("regionalDetail.loading")}
                </p>
              )}
            </section>

            <section className="mt-14" aria-labelledby="region-chart-heading">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="region-chart-heading"
                  className="font-display text-xl font-semibold text-slate-900 dark:text-white"
                >
                  {t("regionalDetail.forecastChart")}
                </h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="export-png"
                    onClick={exportPng}
                    disabled={pngDisabled}
                    aria-disabled={pngDisabled}
                    className="rounded-lg bg-teal-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {t("regionalDetail.exportChartPNG")}
                  </button>
                  <button
                    type="button"
                    data-testid="export-csv"
                    onClick={exportCsv}
                    disabled={exportDisabled}
                    aria-disabled={exportDisabled}
                    className="rounded-lg border border-line bg-panel/60 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200"
                  >
                    {t("regionalDetail.exportCSV")}
                  </button>
                  <button
                    type="button"
                    data-testid="export-md"
                    onClick={exportMarkdown}
                    disabled={exportDisabled}
                    aria-disabled={exportDisabled}
                    className="rounded-lg border border-line bg-panel/60 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-400/40 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-200"
                  >
                    {t("regionalDetail.exportMd")}
                  </button>
                </div>
              </div>
              <div
                data-testid="region-forecast-chart"
                className="relative mt-4 h-[320px] w-full overflow-hidden rounded-2xl border border-line bg-panel/60 p-3"
              >
                <canvas
                  ref={canvasRef}
                  aria-label={t("regionalDetail.chart.aria")}
                  className="h-full w-full"
                />
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
