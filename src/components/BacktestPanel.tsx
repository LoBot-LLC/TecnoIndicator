"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CategoryScale,
  Chart,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import type { ChartConfiguration, ChartDataset, TooltipItem } from "chart.js";
import {
  BarChart3,
  BellRing,
  Database,
  FileText,
  Loader2,
  Play,
  RotateCcw,
  TrendingUp,
} from "lucide-react";
import Reveal from "./Reveal";
import { COMMODITIES, EVAL_REGIONS, regionById } from "../lib/model";
import type { CommodityId, RegionId } from "../lib/model";
import { HISTORY_YEARS } from "../lib/backtest/history";
import type {
  BacktestDirection,
  BacktestRequest,
  BacktestResult,
  BacktestStrategy,
} from "../lib/backtest/types";
import { useAlerts } from "../hook/useAlerts";
import { downloadBacktestCsv, useBacktest } from "../hook/useBacktest";
import { useLanguage } from "../i18n/LanguageContext";

// Chart.js is only instantiated inside useEffect against a real canvas.
if (typeof window !== "undefined") {
  Chart.register(
    CategoryScale,
    Legend,
    LineController,
    LineElement,
    LinearScale,
    PointElement,
    Tooltip,
  );
}

const MAX_YEAR = new Date().getFullYear();
const MIN_SELECT_YEAR = MAX_YEAR - HISTORY_YEARS;
const DEFAULT_YEAR_FROM = MAX_YEAR - HISTORY_YEARS + 1;
const HORIZON_OPTIONS = [1, 2, 3, 4, 6, 12] as const;
const LOOKBACK_MONTHS = 12;

const inputClass =
  "w-full rounded-lg border border-line bg-base/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition-colors focus:border-teal-400 dark:focus:border-teal-300";

const labelClass =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-500";

const STRATEGIES: BacktestStrategy[] = ["alert", "forecast"];

function defaultThreshold(commodity: CommodityId, region: RegionId): string {
  const base = regionById(region).bases[commodity];
  return String(Math.round(base * 100) / 100);
}

function getChartColors(isDark: boolean) {
  if (isDark) {
    return {
      legendLabel: "rgba(226,232,240,0.95)",
      tooltipBg: "rgba(10,17,34,0.95)",
      tooltipBorder: "#1b2740",
      tooltipTitle: "#f1f5f9",
      tooltipBody: "#e2e8f0",
      xGrid: "rgba(148,163,184,0.12)",
      xBorder: "#1b2740",
      xTicks: "rgba(226,232,240,0.95)",
      yGrid: "rgba(148,163,184,0.12)",
    };
  }
  return {
    legendLabel: "rgba(30,41,59,0.75)",
    tooltipBg: "rgba(255,255,255,0.95)",
    tooltipBorder: "#e2e8f0",
    tooltipTitle: "#0f172a",
    tooltipBody: "#334155",
    xGrid: "rgba(148,163,184,0.1)",
    xBorder: "#e2e8f0",
    xTicks: "rgba(30,41,59,0.6)",
    yGrid: "rgba(148,163,184,0.1)",
  };
}

function buildChartConfig(
  result: BacktestResult,
  labels: Record<string, string>,
  isDark: boolean,
): ChartConfiguration<"line", (number | null)[], string> {
  const colors = getChartColors(isDark);
  const meta = COMMODITIES.find((c) => c.id === result.request.commodity) ?? COMMODITIES[0];
  const unit = meta.unit;
  const decimals = meta.decimals;
  const timeline = result.timeline;

  const datasets: ChartDataset<"line", (number | null)[]>[] = [
    {
      label: labels.actual,
      data: timeline.map((p) => p.actual),
      borderColor: meta.color,
      backgroundColor: meta.color,
      borderWidth: 2.2,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.3,
      fill: false,
      yAxisID: "y",
    },
  ];

  if (result.strategy === "alert" && typeof result.request.threshold === "number") {
    const threshold = result.request.threshold;
    datasets.push({
      label: labels.threshold,
      data: timeline.map(() => threshold),
      borderColor: "#fb7185",
      backgroundColor: "#fb7185",
      borderWidth: 1.5,
      borderDash: [6, 6],
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0,
      fill: false,
      yAxisID: "y",
    });
  }

  if (result.strategy === "forecast") {
    datasets.push({
      label: labels.forecast,
      data: timeline.map((p) => p.forecast),
      borderColor: "#a78bfa",
      backgroundColor: "#a78bfa",
      borderWidth: 2,
      borderDash: [5, 4],
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.3,
      spanGaps: true,
      fill: false,
      yAxisID: "y",
    });
    datasets.push({
      label: labels.equity,
      data: timeline.map((p) => p.equity),
      borderColor: "#34d399",
      backgroundColor: "#34d399",
      borderWidth: 1.8,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.25,
      fill: false,
      yAxisID: "yEquity",
    });
  }

  const scales: Record<string, unknown> = {
    x: {
      grid: { color: colors.xGrid },
      border: { color: colors.xBorder },
      ticks: {
        color: colors.xTicks,
        font: { family: "Geist Variable", size: 11 },
        maxTicksLimit: 8,
        maxRotation: 0,
      },
    },
    y: {
      position: "left",
      border: { display: false },
      grid: { color: colors.yGrid },
      ticks: {
        color: colors.xTicks,
        font: { family: "Geist Variable", size: 11 },
        maxTicksLimit: 6,
      },
      title: {
        display: true,
        text: unit,
        color: colors.legendLabel,
        font: { family: "Geist Variable", size: 10, weight: 600 as const },
      },
    },
  };

  if (result.strategy === "forecast") {
    scales.yEquity = {
      position: "right",
      border: { display: false },
      grid: { drawOnChartArea: false },
      ticks: {
        color: colors.xTicks,
        font: { family: "Geist Variable", size: 11 },
        maxTicksLimit: 5,
      },
      title: {
        display: true,
        text: labels.equity,
        color: colors.legendLabel,
        font: { family: "Geist Variable", size: 10, weight: 600 as const },
      },
    };
  }

  return {
    type: "line",
    data: {
      labels: timeline.map((p) => p.period.slice(0, 7)),
      datasets,
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 380, easing: "easeOutQuart" },
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: colors.legendLabel,
            boxWidth: 12,
            boxHeight: 12,
            usePointStyle: true,
            pointStyle: "circle",
            padding: 14,
            font: { family: "Geist Variable", size: 11 },
          },
        },
        tooltip: {
          backgroundColor: colors.tooltipBg,
          borderColor: colors.tooltipBorder,
          borderWidth: 1,
          titleColor: colors.tooltipTitle,
          bodyColor: colors.tooltipBody,
          padding: 12,
          cornerRadius: 10,
          titleFont: {
            family: "Bricolage Grotesque Variable",
            size: 13,
            weight: 600 as const,
          },
          bodyFont: { family: "Geist Variable", size: 12 },
          callbacks: {
            label: (ctx: TooltipItem<"line">) => {
              const parsed = ctx.parsed as { y?: number | null } | null;
              const value = parsed?.y;
              if (value === null || value === undefined) return ` ${ctx.dataset.label}: —`;
              const text =
                ctx.dataset.yAxisID === "yEquity"
                  ? value.toFixed(3)
                  : `${value.toFixed(decimals)} ${unit}`;
              return ` ${ctx.dataset.label}: ${text}`;
            },
          },
        },
      },
      scales,
    },
  } as unknown as ChartConfiguration<"line", (number | null)[], string>;
}

export default function BacktestPanel() {
  const { t } = useLanguage();
  const { alerts } = useAlerts();
  const { loading, error, result, dataSource, run, reset } = useBacktest();

  const [commodity, setCommodity] = useState<CommodityId>("oil");
  const [region, setRegion] = useState<RegionId>("global");
  const [strategy, setStrategy] = useState<BacktestStrategy>("alert");
  const [direction, setDirection] = useState<BacktestDirection>("above");
  const [threshold, setThreshold] = useState(() => defaultThreshold("oil", "global"));
  const [yearFrom, setYearFrom] = useState(DEFAULT_YEAR_FROM);
  const [yearTo, setYearTo] = useState(MAX_YEAR);
  const [horizonMonths, setHorizonMonths] = useState<number>(6);
  const [presetId, setPresetId] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart<"line", (number | null)[], string> | null>(null);

  const commodityMeta = useMemo(
    () => COMMODITIES.find((c) => c.id === commodity) ?? COMMODITIES[0],
    [commodity],
  );
  const unit = commodityMeta.unit;

  const yearOptions = useMemo(
    () =>
      Array.from({ length: MAX_YEAR - MIN_SELECT_YEAR + 1 }, (_, i) => MIN_SELECT_YEAR + i),
    [],
  );

  const displayError = localError ?? error;

  // Render / update the timeline chart whenever results change.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!result || !canvas) return;
    chartRef.current?.destroy();
    chartRef.current = null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const isDark = document.documentElement.classList.contains("dark");
    const config = buildChartConfig(
      result,
      {
        actual: t("backtest.chart.actual"),
        forecast: t("backtest.chart.forecast"),
        equity: t("backtest.chart.equity"),
        threshold: t("backtest.chart.threshold"),
      },
      isDark,
    );
    chartRef.current = new Chart(ctx, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [result, t]);

  const handleCommodityChange = (next: CommodityId) => {
    setCommodity(next);
    setThreshold(defaultThreshold(next, region));
  };

  const handleRegionChange = (next: RegionId) => {
    setRegion(next);
    setThreshold(defaultThreshold(commodity, next));
  };

  const buildRequest = (): BacktestRequest => ({
    commodity,
    region,
    strategy,
    direction: strategy === "alert" ? direction : undefined,
    threshold: strategy === "alert" ? Number(threshold) : undefined,
    yearFrom,
    yearTo,
    horizonMonths: strategy === "forecast" ? horizonMonths : undefined,
    lookbackMonths: LOOKBACK_MONTHS,
  });

  const launch = (request: BacktestRequest) => {
    setLocalError(null);
    void run(request);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (strategy === "alert") {
      const value = Number(threshold);
      if (!threshold.trim() || !Number.isFinite(value) || value <= 0) {
        setLocalError(t("backtest.error.threshold"));
        return;
      }
    }
    if (yearFrom > yearTo) {
      setLocalError(t("backtest.error.yearRange"));
      return;
    }
    launch(buildRequest());
  };

  const handlePresetChange = (id: string) => {
    setPresetId(id);
    const alert = alerts.find((a) => a.id === id);
    if (!alert) return;
    const nextCommodity = alert.commodity as CommodityId;
    const nextRegion = alert.region as RegionId;
    const from = Math.min(Math.max(alert.year_from, MIN_SELECT_YEAR), MAX_YEAR);
    const to = Math.min(Math.max(alert.year_to, MIN_SELECT_YEAR), MAX_YEAR);
    const nextYearFrom = from <= to ? from : MIN_SELECT_YEAR;
    const nextYearTo = Math.max(to, nextYearFrom);
    setCommodity(nextCommodity);
    setRegion(nextRegion);
    setStrategy("alert");
    setDirection(alert.direction);
    setThreshold(String(alert.threshold));
    setYearFrom(nextYearFrom);
    setYearTo(nextYearTo);
    launch({
      commodity: nextCommodity,
      region: nextRegion,
      strategy: "alert",
      direction: alert.direction,
      threshold: alert.threshold,
      yearFrom: nextYearFrom,
      yearTo: nextYearTo,
      lookbackMonths: LOOKBACK_MONTHS,
    });
  };

  const handleReset = () => {
    setPresetId("");
    setLocalError(null);
    reset();
  };

  const dataSourceLabel =
    dataSource === "supabase"
      ? t("backtest.dataSource.supabase")
      : dataSource === "local_model"
        ? t("backtest.dataSource.local_model")
        : t("backtest.dataSource.historical_model");

  const resultMeta = result
    ? COMMODITIES.find((c) => c.id === result.request.commodity) ?? COMMODITIES[0]
    : commodityMeta;

  const fmtPrice = (value: number | null | undefined): string => {
    if (value === null || value === undefined || !Number.isFinite(value)) return "—";
    return `${value.toLocaleString(undefined, {
      minimumFractionDigits: resultMeta.decimals,
      maximumFractionDigits: resultMeta.decimals,
    })} ${resultMeta.unit}`;
  };
  const fmtRate = (value: number | null | undefined): string =>
    value === null || value === undefined || !Number.isFinite(value)
      ? "—"
      : `${(value * 100).toFixed(1)}%`;
  const fmtPct = (value: number | null | undefined): string =>
    value === null || value === undefined || !Number.isFinite(value)
      ? "—"
      : `${value.toFixed(1)}%`;
  const fmtError = (value: number | null | undefined): string =>
    value === null || value === undefined || !Number.isFinite(value)
      ? "—"
      : `${value.toFixed(resultMeta.decimals)} ${resultMeta.unit}`;

  const metrics: Array<{ label: string; value: string }> = [];
  if (result) {
    const m = result.metrics;
    if (result.strategy === "alert") {
      metrics.push(
        { label: t("backtest.metric.hitRate"), value: fmtRate(m.hitRate) },
        { label: t("backtest.metric.falseAlarmRate"), value: fmtRate(m.falseAlarmRate) },
      );
    } else {
      metrics.push(
        { label: t("backtest.metric.mae"), value: fmtError(m.mae) },
        { label: t("backtest.metric.mape"), value: fmtPct(m.mape) },
        { label: t("backtest.metric.rmse"), value: fmtError(m.rmse) },
        { label: t("backtest.metric.directionalAccuracy"), value: fmtRate(m.directionalAccuracy) },
        { label: t("backtest.metric.strategyReturn"), value: fmtPct(m.strategyReturnPct) },
        { label: t("backtest.metric.buyHoldReturn"), value: fmtPct(m.buyHoldReturnPct) },
      );
    }
    metrics.push(
      { label: t("backtest.metric.avgPrice"), value: fmtPrice(m.avgPrice) },
      { label: t("backtest.metric.minPrice"), value: fmtPrice(m.minPrice) },
      { label: t("backtest.metric.maxPrice"), value: fmtPrice(m.maxPrice) },
      { label: t("backtest.metric.volatility"), value: fmtPct(m.annualizedVolatilityPct) },
      { label: t("backtest.metric.maxDrawdown"), value: fmtPct(m.maxDrawdownPct) },
      { label: t("backtest.metric.observations"), value: String(m.observations) },
    );
  }

  return (
    <section id="backtest" className="relative scroll-mt-20 border-t border-line py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <p className="eyebrow">{t("backtest.eyebrow")}</p>
            <h2 className="reading-text display-md mt-3 text-slate-900 dark:text-white">
              {t("backtest.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-500">
              {t("backtest.desc")}
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
          {/* Setup form */}
          <Reveal>
            <form
              onSubmit={handleSubmit}
              className="glass rounded-2xl p-5 sm:p-6"
              noValidate
            >
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                {t("backtest.form.title")}
              </h3>

              {alerts.length > 0 && (
                <div className="mt-4">
                  <label htmlFor="backtest-preset" className={labelClass}>
                    {t("backtest.preset.label")}
                  </label>
                  <select
                    id="backtest-preset"
                    value={presetId}
                    onChange={(e) => handlePresetChange(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">{t("backtest.preset.placeholder")}</option>
                    {alerts.map((a) => {
                      const meta =
                        COMMODITIES.find((c) => c.id === a.commodity) ?? COMMODITIES[0];
                      return (
                        <option key={a.id} value={a.id}>
                          {t("backtest.preset.option", {
                            commodity: meta.short,
                            region: regionById(a.region).short,
                            direction:
                              a.direction === "above"
                                ? t("backtest.direction.above")
                                : t("backtest.direction.below"),
                            threshold: a.threshold,
                            unit: meta.unit,
                          })}
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="backtest-commodity" className={labelClass}>
                    {t("backtest.form.commodity")}
                  </label>
                  <select
                    id="backtest-commodity"
                    value={commodity}
                    onChange={(e) => handleCommodityChange(e.target.value as CommodityId)}
                    className={inputClass}
                  >
                    {COMMODITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                    {t("backtest.form.unitHint", { unit })}
                  </p>
                </div>

                <div>
                  <label htmlFor="backtest-region" className={labelClass}>
                    {t("backtest.form.region")}
                  </label>
                  <select
                    id="backtest-region"
                    value={region}
                    onChange={(e) => handleRegionChange(e.target.value as RegionId)}
                    className={inputClass}
                  >
                    <option value="global">{t("forecast.global")}</option>
                    {EVAL_REGIONS.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="backtest-strategy" className={labelClass}>
                    {t("backtest.form.strategy")}
                  </label>
                  <select
                    id="backtest-strategy"
                    value={strategy}
                    onChange={(e) => setStrategy(e.target.value as BacktestStrategy)}
                    className={inputClass}
                  >
                    {STRATEGIES.map((s) => (
                      <option key={s} value={s}>
                        {s === "alert"
                          ? t("backtest.strategy.alert")
                          : t("backtest.strategy.forecast")}
                      </option>
                    ))}
                  </select>
                </div>

                {strategy === "alert" && (
                  <>
                    <div>
                      <label htmlFor="backtest-direction" className={labelClass}>
                        {t("backtest.form.direction")}
                      </label>
                      <select
                        id="backtest-direction"
                        value={direction}
                        onChange={(e) => setDirection(e.target.value as BacktestDirection)}
                        className={inputClass}
                      >
                        <option value="above">{t("backtest.direction.above")}</option>
                        <option value="below">{t("backtest.direction.below")}</option>
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label htmlFor="backtest-threshold" className={labelClass}>
                        {t("backtest.form.threshold")}
                      </label>
                      <input
                        id="backtest-threshold"
                        type="number"
                        min="0"
                        step="any"
                        value={threshold}
                        onChange={(e) => setThreshold(e.target.value)}
                        className={inputClass}
                        aria-invalid={!!localError}
                        aria-describedby="backtest-unit-hint"
                      />
                      <p
                        id="backtest-unit-hint"
                        className="mt-1 text-[10px] text-slate-500 dark:text-slate-400"
                      >
                        {t("backtest.form.unitHint", { unit })}
                      </p>
                    </div>
                  </>
                )}

                {strategy === "forecast" && (
                  <div className="sm:col-span-2">
                    <label htmlFor="backtest-horizon" className={labelClass}>
                      {t("backtest.form.horizon")}
                    </label>
                    <select
                      id="backtest-horizon"
                      value={horizonMonths}
                      onChange={(e) => setHorizonMonths(Number(e.target.value))}
                      className={inputClass}
                    >
                      {HORIZON_OPTIONS.map((h) => (
                        <option key={h} value={h}>
                          {h === 1
                            ? t("backtest.monthOne")
                            : t("backtest.months", { months: h })}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="backtest-year-from" className={labelClass}>
                    {t("backtest.form.yearFrom")}
                  </label>
                  <select
                    id="backtest-year-from"
                    value={yearFrom}
                    onChange={(e) => setYearFrom(Number(e.target.value))}
                    className={inputClass}
                    aria-invalid={!!localError}
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="backtest-year-to" className={labelClass}>
                    {t("backtest.form.yearTo")}
                  </label>
                  <select
                    id="backtest-year-to"
                    value={yearTo}
                    onChange={(e) => setYearTo(Number(e.target.value))}
                    className={inputClass}
                  >
                    {yearOptions
                      .filter((y) => y >= yearFrom)
                      .map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={loading}
                  aria-busy={loading}
                  className="inline-flex items-center gap-2 rounded-full bg-teal-500 px-5 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                  {loading ? t("backtest.form.running") : t("backtest.form.run")}
                </button>
                {result && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/5 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-700 transition-colors hover:border-line-strong"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {t("backtest.form.reset")}
                  </button>
                )}
              </div>

              {displayError && (
                <p
                  role="alert"
                  className="mt-3 text-xs font-medium text-rose-500 dark:text-rose-400"
                >
                  {displayError}
                </p>
              )}
            </form>
          </Reveal>

          {/* Results / empty state */}
          <Reveal delay={60}>
            <div className="glass-soft min-h-[280px] rounded-2xl p-5 sm:p-6">
              {!result ? (
                <div>
                  <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                    <BellRing className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                    {t("backtest.empty.title")}
                  </h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl border border-line bg-base/40 p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <BellRing className="h-3.5 w-3.5 text-oil" />
                        {t("backtest.empty.alertTitle")}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t("backtest.empty.alertBody")}
                      </p>
                    </div>
                    <div className="rounded-xl border border-line bg-base/40 p-4">
                      <p className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                        <TrendingUp className="h-3.5 w-3.5 text-teal-400 dark:text-teal-300" />
                        {t("backtest.empty.forecastTitle")}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        {t("backtest.empty.forecastBody")}
                      </p>
                    </div>
                  </div>
                  <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-400 dark:text-teal-300" />
                    <span>{t("backtest.empty.dataNote")}</span>
                  </p>
                </div>
              ) : (
                <div aria-live="polite">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                      <BarChart3 className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                      {t("backtest.results.title")}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-300">
                        <Database className="h-3 w-3" />
                        {dataSourceLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => downloadBacktestCsv(result)}
                        aria-label={t("backtest.export.aria")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:border-water/40 hover:text-water"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {t("backtest.export.csv")}
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 rounded-xl border border-line bg-base/40 p-4">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-500">
                      {t("backtest.results.summaryLabel")}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                      {result.summary}
                    </p>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                    {metrics.map((metric) => (
                      <div
                        key={metric.label}
                        className="rounded-xl border border-line bg-base/40 px-3 py-2.5"
                      >
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                          {metric.label}
                        </p>
                        <p className="mt-0.5 font-display text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {metric.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
        </div>

        {result && (
          <>
            {/* Timeline chart */}
            <Reveal delay={100}>
              <div className="glass mt-6 rounded-[1.75rem] p-5 sm:p-6">
                <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                      {t("backtest.chart.title")}
                    </h3>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-400">
                      {t("backtest.chart.note")}
                    </p>
                  </div>
                </div>
                <div className="h-[320px] w-full sm:h-[380px]">
                  <canvas ref={canvasRef} aria-label={t("backtest.chart.aria")} />
                </div>
              </div>
            </Reveal>

            {/* Annual breakdown */}
            <Reveal delay={140}>
              <div className="glass-soft mt-6 overflow-hidden rounded-2xl">
                <div className="border-b border-line px-5 py-4 sm:px-6">
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                    {t("backtest.annual.title")}
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-line bg-base/40 text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-500">
                        <th className="px-5 py-3 font-semibold sm:px-6">
                          {t("backtest.annual.year")}
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          {t("backtest.annual.avgActual")}
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          {t("backtest.annual.avgForecast")}
                        </th>
                        <th className="px-3 py-3 text-right font-semibold">
                          {t("backtest.annual.fires")}
                        </th>
                        <th className="px-5 py-3 text-right font-semibold sm:px-6">
                          {t("backtest.annual.hitRate")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.annual.map((row) => (
                        <tr
                          key={row.year}
                          className="border-b border-line/60 transition-colors hover:bg-panel/3"
                        >
                          <td className="px-5 py-2.5 font-display font-semibold tabular-nums text-slate-900 dark:text-slate-900 sm:px-6">
                            {row.year}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-800 dark:text-slate-800">
                            {fmtPrice(row.avgActual)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-700 dark:text-slate-800">
                            {row.avgForecast === null ? "—" : fmtPrice(row.avgForecast)}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-slate-800 dark:text-slate-800">
                            {row.alertFires}
                          </td>
                          <td className="px-5 py-2.5 text-right tabular-nums text-slate-800 dark:text-slate-800 sm:px-6">
                            {fmtRate(row.hitRate)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </Reveal>

            {/* Domestic timeline table (accessible fallback to the chart) */}
            <Reveal delay={180}>
              <details className="glass-soft mt-6 overflow-hidden rounded-2xl">
                <summary className="cursor-pointer list-none px-5 py-4 font-display text-base font-semibold text-slate-900 dark:text-white sm:px-6">
                  {t("backtest.timeline.title")}
                </summary>
                <div className="max-h-80 overflow-auto border-t border-line">
                  <table className="w-full text-left text-xs">
                    <caption className="sr-only">{t("backtest.timeline.caption")}</caption>
                    <thead className="sticky top-0 bg-base/90 backdrop-blur">
                      <tr className="border-b border-line text-[10px] uppercase tracking-wider text-slate-700 dark:text-slate-500">
                        <th className="px-4 py-2.5 font-semibold sm:px-6">
                          {t("backtest.timeline.period")}
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          {t("backtest.timeline.actual")}
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          {t("backtest.timeline.forecast")}
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          {t("backtest.timeline.signal")}
                        </th>
                        <th className="px-3 py-2.5 text-right font-semibold">
                          {t("backtest.timeline.alertFired")}
                        </th>
                        <th className="px-4 py-2.5 text-right font-semibold sm:px-6">
                          {t("backtest.timeline.equity")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.timeline.map((point) => (
                        <tr
                          key={point.period}
                          className="border-b border-line/50 last:border-0"
                        >
                          <td className="px-4 py-2 tabular-nums text-slate-700 dark:text-slate-800 sm:px-6">
                            {point.period.slice(0, 7)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-800 dark:text-slate-800">
                            {fmtPrice(point.actual)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums text-slate-700 dark:text-slate-800">
                            {point.forecast === null ? "—" : fmtPrice(point.forecast)}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-700 dark:text-slate-800">
                            {point.signal ?? "—"}
                          </td>
                          <td className="px-3 py-2 text-right text-slate-700 dark:text-slate-800">
                            {point.alertFired
                              ? t("backtest.timeline.yes")
                              : t("backtest.timeline.no")}
                          </td>
                          <td className="px-4 py-2 text-right tabular-nums text-slate-700 dark:text-slate-800 sm:px-6">
                            {point.equity === null ? "—" : point.equity.toFixed(3)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </Reveal>
          </>
        )}
      </div>
    </section>
  );
}
