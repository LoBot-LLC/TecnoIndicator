"use client";

import { useEffect, useState, useRef } from "react";
import { useTheme } from "@/context/ThemeContext";
import { useLanguage } from "@/i18n/LanguageContext";
import { localizeRegion } from "@/i18n/regionText";
import { COMMODITIES } from "@/lib/model";
import { regionById, type RegionEvaluation, type RegionId } from "@/lib/model";
import { buildRegionalCSV, downloadFile } from "@/lib/model";
import { buildRegionalMarkdown } from "@/lib/markdown";
import { Chart } from "chart.js";
import { BarElement, CategoryScale, Legend, LinearScale, Tooltip } from "chart.js";

if (typeof window !== "undefined") {
  Chart.register(BarElement, CategoryScale, Legend, LinearScale, Tooltip);
}

// Server caps the factor window too; display guarantee: show at most 8
// dynamic AI Factors per continent.
const MAX_AI_FACTORS = 8;

interface RegionDetailProps {
  regionId: string;
}

export default function RegionDetailPage({ regionId }: RegionDetailProps) {
  const { theme } = useTheme();
  const { t, language } = useLanguage();
  const chartRef = useRef<HTMLCanvasElement>(null);
  const chartInstanceRef = useRef<any | null>(null);

  const [factors, setFactors] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [forecastData, setForecastData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch data on mount
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [factorsRes, analyticsRes, forecastRes] = await Promise.all([
          fetch(`/api/regional-factors?region=${regionId}`).then((r) => r.json()),
          fetch(`/api/regional-analytics?region=${regionId}`).then((r) => r.json()),
          fetch(`/api/regional-forecast?region=${regionId}`).then((r) => r.json()),
        ]);
        if (!cancelled) {
          setFactors(factorsRes.data || []);
          setAnalytics(analyticsRes.data || {});
          setForecastData(forecastRes.data || null);
        }
      } catch (err) {
        if (!cancelled) setError((err as Error).message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [regionId]);

  // Initialize chart when data is ready
  useEffect(() => {
    if (!forecastData || !chartRef.current) return;

    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }

    // forecastData is RegionalForecastPoint[] — each point has year, oil/electricity/water {avg,min,max}
    const labels = forecastData?.map((p: any) => p.year) ?? [];
    const datasets = [
      {
        label: t("regionalDetail.chart.spot", { year: forecastData?.[0]?.year ?? 2026 }),
        data: forecastData?.map((p: any) => p.oil?.avg ?? 0) ?? [],
        backgroundColor: theme === "dark" ? "rgba(30,41,59,0.6)" : "rgba(255,255,255,0.2)",
        borderColor: theme === "dark" ? "rgba(30,41,59,0.8)" : "rgba(30,41,59,0.6)",
        borderWidth: 1,
      },
      {
        label: t("regionalDetail.chart.forecast", { year: (forecastData?.[0]?.year ?? 2026) + 10 }),
        data: forecastData?.map((p: any) => p.oil?.max ?? 0) ?? [],
        backgroundColor: theme === "dark" ? "rgba(30,41,59,0.4)" : "rgba(255,255,255,0.1)",
        borderColor: theme === "dark" ? "rgba(30,41,59,0.6)" : "rgba(30,41,59,0.4)",
        borderWidth: 1,
        borderDash: [5, 5],
      },
    ];

    const ctx = chartRef.current.getContext("2d");
    if (!ctx) return;

    chartInstanceRef.current = new Chart(ctx, {
      type: "bar",
      data: { labels, datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 500 },
        plugins: {
          legend: { position: "top" },
          tooltip: { mode: "index", intersect: false },
        },
        scales: {
          x: {
            stacked: false,
            grid: { display: false },
            ticks: { color: theme === "dark" ? "#e2e8f0" : "#334155" },
          },
          y: {
            stacked: false,
            grid: { color: theme === "dark" ? "rgba(148,163,184,0.1)" : "rgba(148,163,184,0.1)" },
            ticks: { color: theme === "dark" ? "#e2e8f0" : "#334155" },
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [forecastData, theme]);

  if (loading) {
    return <div className="p-6 text-center">{t("regionalDetail.loading")}</div>;
  }

  if (error) {
    return (
      <div className="p-6 text-center text-red-600">
        {t("regionalDetail.error", { message: error })}
      </div>
    );
  }

  const region = localizeRegion(regionById(regionId as RegionId), language);
  const regionName = region.name;
  const regionFlag = region.flag;

  // Prepare factor list for display
  const factorList = factors.map((f) => ({
    ...f,
    regionName,
    regionFlag,
  }));

  // Export handlers
  const exportChartPNG = () => {
    if (!chartInstanceRef.current) return;
    const canvas = chartInstanceRef.current.canvas;
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `tecnoindicator-region-${regionId}-forecast.png`;
    link.click();
  };

  const exportCSV = () => {
    if (!forecastData) return;
    const profile = regionById(regionId as RegionId);
    const evals: RegionEvaluation[] = [
      {
        region: profile,
        spots: {
          oil: forecastData?.[0]?.oil?.avg ?? 0,
          electricity: forecastData?.[0]?.electricity?.avg ?? 0,
          water: forecastData?.[0]?.water?.avg ?? 0,
        },
        horizon: {
          oil: { avg: 0, min: 0, max: 0 },
          electricity: { avg: 0, min: 0, max: 0 },
          water: { avg: 0, min: 0, max: 0 },
        },
        deltaPct: { oil: 0, electricity: 0, water: 0 },
        vsGlobalPct: { oil: 0, electricity: 0, water: 0 },
        score: 0,
        outlook: "neutral",
      },
    ];
    const csv = buildRegionalCSV(evals, (forecastData?.[0]?.year ?? 2026) + 10, regionId as RegionId);
    downloadFile(`tecnoindicator-region-${regionId}-forecast.csv`, csv, "text/csv;charset=utf-8");
  };

  const exportMarkdown = () => {
    if (!forecastData) return;
    const profile = regionById(regionId as RegionId);
    const evals: RegionEvaluation[] = [
      {
        region: profile,
        spots: {
          oil: forecastData?.[0]?.oil?.avg ?? 0,
          electricity: forecastData?.[0]?.electricity?.avg ?? 0,
          water: forecastData?.[0]?.water?.avg ?? 0,
        },
        horizon: {
          oil: { avg: 0, min: 0, max: 0 },
          electricity: { avg: 0, min: 0, max: 0 },
          water: { avg: 0, min: 0, max: 0 },
        },
        deltaPct: { oil: 0, electricity: 0, water: 0 },
        vsGlobalPct: { oil: 0, electricity: 0, water: 0 },
        score: 0,
        outlook: "neutral",
      },
    ];
    const md = buildRegionalMarkdown(
      evals,
      (forecastData?.[0]?.year ?? 2026) + 10,
      regionId as RegionId,
      { factors: factorList },
    );
    downloadFile(`tecnoindicator-region-${regionId}-forecast.md`, md, "text/markdown;charset=utf-8");
  };

  return (
    <section className="p-6">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-4">
          {regionName}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {regionFlag} {regionName}
        </p>

        {/* Region Factors */}
        <div className="mt-8">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
            {t("regionalDetail.factors")}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {factorList.slice(0, MAX_AI_FACTORS).map((f, i) => (
              <div key={f.id} className="rounded-lg border border-line bg-panel/60 p-3 hover:border-line-strong">
                <div className="flex items-start justify-between flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-line bg-base/50 px-2 py-1 text-[9px] font-semibold text-slate-600 dark:text-slate-400">
                      {f.category}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold text-amber-300 border-amber-400/30 bg-amber-400/10">
                      {f.magnitude}
                    </span>
                  </div>
                  <span className="shrink-0 font-display text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    {i + 1}
                  </span>
                </div>
                <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-400 line-clamp-3">
                  {f.explanation}
                </p>
                <div className="mt-2">
                  <span className="text-[9px] font-semibold text-slate-600 dark:text-slate-400">
                    {t("regionalDetail.commodities")}
                  </span>
                  {f.commodities.map((c: string) => {
                    const commodity = COMMODITIES.find((x) => x.id === c)!;
                    return (
                      <span key={c} className="inline-block rounded-full px-1.5 py-0.5 text-[9px] font-semibold" style={{ backgroundColor: `${commodity.color}18` }}>
                        {commodity.short}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Analytics */}
        <div className="mt-12">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
            {t("regionalDetail.analytics")}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(analytics ?? {}).map(([key, value]) => (
              <div key={key} className="rounded-lg border border-line bg-panel/60 p-4">
                <p className="text-[10px] font-semibold uppercase text-slate-700 dark:text-slate-400">
                  {key}
                </p>
                <p className="text-[11px] font-bold text-slate-900 dark:text-white">
                  {String(value)}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Forecast Chart */}
        <div className="mt-16">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-3">
            {t("regionalDetail.forecastChart")}
          </h2>
          <div className="relative h-[300px] w-full rounded-lg border border-line bg-panel/60 overflow-hidden">
            <canvas ref={chartRef} aria-label={t("regionalDetail.chart.aria")} className="w-full h-full" />
            <div className="absolute inset-0 flex items-center justify-center">
              <button
                onClick={exportChartPNG}
                className="rounded-full bg-teal-500/50 hover:bg-teal-600/50 text-white p-2"
                title={t("regionalDetail.exportChartPNG")}
              >
                {t("regionalDetail.exportChartPNG")}
              </button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              onClick={exportCSV}
              className="rounded-lg bg-teal-500/50 hover:bg-teal-600/50 text-white px-4 py-2.5"
              title={t("regionalDetail.exportCSV")}
            >
              {t("regionalDetail.exportCSV")}
            </button>
            <button
              onClick={exportMarkdown}
              className="rounded-lg bg-teal-500/50 hover:bg-teal-600/50 text-white px-4 py-2.5"
              title={t("regionalDetail.exportMd")}
            >
              {t("regionalDetail.exportMd")}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}