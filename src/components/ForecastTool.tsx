import { useEffect, useRef, useState } from "react";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from "chart.js";
import type { ChartConfiguration, ChartDataset, TooltipItem } from "chart.js";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  ChevronRight,
  Droplets,
  FileCode2,
  FileText,
  Fuel,
  Image as ImageIcon,
  Info,
  Loader2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Waves,
  Zap,
} from "lucide-react";
import Reveal from "./Reveal";
import { useFlash } from "../hook/useFlash";
import { useCurrency } from "../context/CurrencyContext";
import { useUnit } from "../context/UnitContext";
import { convertEnergy, convertWater, energyLabel, waterLabel, type EnergyUnit, type LengthUnit } from "../lib/units";
import {
  buildCSV,
  COMMODITIES,
  downloadFile,
  EVAL_REGIONS,
  fmtTime,
  hexToRgba,
  regionById,
  START_YEAR,
  type Commodity,
  type CommodityId,
  type ForecastPoint,
  type LiveCommodityQuote,
  type RegionId,
} from "../lib/model";
import { buildMarkdown } from "../lib/markdown";
import { EVENTS } from "../lib/events";
import { useLanguage } from "../i18n/LanguageContext";
import { localizeRegion } from "../i18n/regionText";
import type { TranslateFn } from "../i18n/LanguageContext";
import AlertsPanel from "./AlertsPanel";
import AlertRuleForm from "./AlertRuleForm";
import type { PriceAlert } from "./AlertsPanel";

/* ------------------------------------------------------------------ */
// Mobile Chart Interactions: pinch-to-zoom, horizontal pan, tap-tooltip
// Self-contained Chart.js v4 plugin — no external dependencies.
// Handles single-finger horizontal pan, two-finger pinch-to-zoom
// (x-axis only), clamps to the data range, and works alongside
// the tap-to-show-tooltip behaviour below.
/* ------------------------------------------------------------------ */

const MobileChartInteractionsPlugin = {
  id: "mobileChartInteractions",

  afterInit(chart: Chart) {
    const canvas = chart.canvas;
    if (!canvas) return;

    const xScale = chart.scales.x;
    if (!xScale) return;

    const labels = chart.data.labels as string[] | undefined;
    const lastIndex = (labels?.length ?? 1) - 1;
    const minRange = 2; // never show fewer than 2 year-categories

    (chart as any).$mobileChartInteractions = { justPanned: false };

    let isPanning = false;
    let isPinching = false;
    let panStartX = 0;
    let panStartMin = 0;
    let panStartMax = 0;
    let pinchStartDist = 0;
    let pinchStartCenterX = 0;
    let pinchStartMin = 0;
    let pinchStartMax = 0;
    let tapStartX = 0;
    let tapStartY = 0;

    const rect = () => canvas.getBoundingClientRect();

    const posFromTouch = (t: Touch) => {
      const r = rect();
      return { x: t.clientX - r.left, y: t.clientY - r.top };
    };

    const clamp = (v: number, lo: number, hi: number) =>
      Math.min(Math.max(v, lo), hi);

    const setRange = (min: number, max: number) => {
      if (xScale.options.min === min && xScale.options.max === max) return;
      xScale.options.min = min;
      xScale.options.max = max;
      chart.update("none");
    };

    canvas.addEventListener(
      "touchstart",
      (e: TouchEvent) => {
        if (e.touches.length === 2) {
          isPinching = true;
          isPanning = false;
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          pinchStartDist = Math.hypot(dx, dy);
          pinchStartCenterX =
            (e.touches[0].clientX + e.touches[1].clientX) / 2 - rect().left;
          pinchStartMin = (xScale.options.min ?? 0) as number;
          pinchStartMax = (xScale.options.max ?? lastIndex) as number;
        } else if (e.touches.length === 1) {
          isPanning = true;
          isPinching = false;
          (chart as any).$mobileChartInteractions.justPanned = false;
          const p = posFromTouch(e.touches[0]);
          panStartX = p.x;
          tapStartX = p.x;
          tapStartY = p.y;
          panStartMin = (xScale.options.min ?? 0) as number;
          panStartMax = (xScale.options.max ?? lastIndex) as number;
        }
      },
      { passive: false },
    );

    canvas.addEventListener(
      "touchmove",
      (e: TouchEvent) => {
        e.preventDefault(); // stop page scroll while interacting with chart
        if (isPinching && e.touches.length === 2) {
          const dx = e.touches[0].clientX - e.touches[1].clientX;
          const dy = e.touches[0].clientY - e.touches[1].clientY;
          const dist = Math.hypot(dx, dy);
          const ratio = dist / pinchStartDist;
          const range = pinchStartMax - pinchStartMin;
          const centerIndex =
            (pinchStartCenterX / canvas.width) * range + pinchStartMin;
          const newRange = range / ratio;
          setRange(
            clamp(centerIndex - newRange / 2, 0, lastIndex - minRange),
            clamp(centerIndex + newRange / 2, minRange, lastIndex),
          );
        } else if (isPanning && e.touches.length === 1) {
          const p = posFromTouch(e.touches[0]);
          const deltaX = p.x - panStartX;
          const range = panStartMax - panStartMin;
          const indexDelta = (deltaX / canvas.width) * range;
          let newMin = panStartMin - indexDelta;
          let newMax = panStartMax - indexDelta;
          if (newMin < 0) {
            newMax -= newMin;
            newMin = 0;
          }
          if (newMax > lastIndex) {
            newMin -= newMax - lastIndex;
            newMax = lastIndex;
          }
          newMin = clamp(newMin, 0, lastIndex - minRange);
          newMax = clamp(newMax, minRange, lastIndex);
          setRange(newMin, newMax);
          panStartX = p.x;
          if (Math.hypot(p.x - tapStartX, p.y - tapStartY) > 10) {
            (chart as any).$mobileChartInteractions.justPanned = true;
          }
        }
      },
      { passive: false },
    );

    canvas.addEventListener(
      "touchend",
      (e: TouchEvent) => {
        const p = posFromTouch(e.changedTouches[0]);
        const moved = Math.hypot(p.x - tapStartX, p.y - tapStartY);
        if (isPinching || moved > 10) {
          (chart as any).$mobileChartInteractions.justPanned = true;
          e.preventDefault(); // suppress synthesized click after pan/pinch
        }
        isPanning = false;
        isPinching = false;
        setTimeout(() => {
          (chart as any).$mobileChartInteractions.justPanned = false;
        }, 150);
      },
      { passive: false },
    );

    canvas.addEventListener("touchcancel", () => {
      isPanning = false;
      isPinching = false;
      (chart as any).$mobileChartInteractions.justPanned = false;
    });
  },
};

// Chart.js is only ever instantiated inside useEffect against a real canvas,
// so registering here is safe even while the tree is server-rendered.
if (typeof window !== "undefined") {
  Chart.register(
    BarController,
    BarElement,
    CategoryScale,
    Filler,
    Legend,
    LineController,
    LineElement,
    LinearScale,
    MobileChartInteractionsPlugin,
    PointElement,
    Tooltip,
  );
}

type ChartKind = "line" | "bar";

const ICONS: Record<CommodityId, typeof Fuel> = {
  oil: Fuel,
  electricity: Zap,
  water: Droplets,
};

const AXIS: Record<CommodityId, string> = {
  oil: "yOil",
  electricity: "yElec",
  water: "yWater",
};

const QUICK_HORIZONS = [1, 3, 5, 7, 10];

type FancyDataset = ChartDataset<ChartKind, number[]> & {
  unit?: string;
  decimals?: number;
};

function convertByCommodity(
  v: number,
  id: CommodityId,
  lengthUnit: LengthUnit,
  energyUnit: EnergyUnit,
): number {
  if (id === "electricity") return convertEnergy(v, energyUnit);
  if (id === "water") return convertWater(v, lengthUnit);
  return v;
}

function unitForCommodity(id: CommodityId, lengthUnit: LengthUnit, energyUnit: EnergyUnit): string {
  if (id === "electricity") return energyLabel(energyUnit);
  if (id === "water") return waterLabel(lengthUnit);
  return "bbl";
}

function buildDatasets(
  points: ForecastPoint[],
  type: ChartKind,
  bands: boolean,
  lengthUnit: LengthUnit,
  energyUnit: EnergyUnit,
  t: TranslateFn,
): FancyDataset[] {
  const datasets: FancyDataset[] = [];
  for (const c of COMMODITIES) {
    const u = unitForCommodity(c.id, lengthUnit, energyUnit);
    datasets.push({
      label: t("forecast.chartAvg", { name: c.short }),
      data: points.map((p) => convertByCommodity(p[c.id].avg, c.id, lengthUnit, energyUnit)),
      borderColor: c.color,
      backgroundColor: type === "bar" ? hexToRgba(c.color, 0.72) : c.color,
      yAxisID: AXIS[c.id],
      unit: `USD/${u}`,
      decimals: c.decimals,
      order: 1,
      ...(type === "line"
        ? {
            type: "line" as const,
            borderWidth: 2.5,
            pointRadius: 3,
            pointHoverRadius: 6,
            pointBackgroundColor: c.color,
            tension: 0.35,
            fill: false,
          }
        : {
            type: "bar" as const,
            borderRadius: 5,
            borderWidth: 0,
            maxBarThickness: 26,
          }),
    });

    if (type === "line" && bands) {
      for (const key of ["min", "max"] as const) {
        datasets.push({
          label: t(key === "min" ? "forecast.chartMin" : "forecast.chartMax", { name: c.short }),
          data: points.map((p) => convertByCommodity(p[c.id][key], c.id, lengthUnit, energyUnit)),
          borderColor: hexToRgba(c.color, 0.42),
          backgroundColor: "transparent",
          yAxisID: AXIS[c.id],
          unit: `USD/${u}`,
          decimals: c.decimals,
          order: 3,
          type: "line",
          borderWidth: 1.5,
          borderDash: [6, 6],
          pointRadius: 0,
          pointHoverRadius: 4,
          tension: 0.35,
          fill: false,
        });
      }
    }
  }
  return datasets;
}

function axisRange(
  points: ForecastPoint[],
  id: CommodityId,
  lengthUnit: LengthUnit,
  energyUnit: EnergyUnit,
) {
  const vals = points.flatMap((p) => [
    convertByCommodity(p[id].min, id, lengthUnit, energyUnit),
    convertByCommodity(p[id].max, id, lengthUnit, energyUnit),
  ]);
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo) * 0.14 || 1;
  return { min: Math.max(0, lo - pad), max: hi + pad };
}

type PriceFormatter = (value: number, currency: string) => string;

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

function buildConfig(
  type: ChartKind,
  points: ForecastPoint[],
  bands: boolean,
  fmt: PriceFormatter,
  currencyCode: string,
  lengthUnit: LengthUnit,
  energyUnit: EnergyUnit,
  t: TranslateFn,
  isDark?: boolean,
): ChartConfiguration<ChartKind, number[], string> {
  const theme =
    isDark ?? (typeof document !== "undefined" && document.documentElement.classList.contains("dark"));
  const colors = getChartColors(theme);
  const axisOpts = (id: CommodityId, title: string, color: string) => ({
    position: (id === "oil" ? "left" : "right") as "left" | "right",
    weight: id === "water" ? 2 : 1,
    border: { display: false },
    grid: {
      color: id === "oil" ? colors.yGrid : "transparent",
      drawOnChartArea: id === "oil",
    },
    ticks: {
      color: hexToRgba(color, 0.8),
      font: { family: "Inter", size: 10 },
      maxTicksLimit: 6,
    },
    title: {
      display: true,
      text: title,
      color: hexToRgba(color, 0.55),
      font: { family: "Inter", size: 10, weight: 600 as const },
    },
    ...axisRange(points, id, lengthUnit, energyUnit),
  });

  return {
    type,
    data: {
      labels: points.map((p) => p.label),
      datasets: buildDatasets(points, type, bands, lengthUnit, energyUnit, t) as ChartDataset<
        ChartKind,
        number[]
      >[],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 420, easing: "easeOutQuart" },
      interaction: { mode: "index", intersect: false },
      // Tap-to-show tooltip on touch devices (desktop hover is unchanged).
      onClick: (e: MouseEvent, elements: { datasetIndex: number; index: number }[], chart: Chart) => {
        const isTouch =
          typeof window !== "undefined" &&
          ("ontouchstart" in window || (navigator as any).maxTouchPoints > 0);
        if (!isTouch) return;
        // A pan/pinch just finished — don't open the tooltip.
        if ((chart as any).$mobileChartInteractions?.justPanned) return;
        if (!chart.tooltip) return;
        if (elements.length > 0) {
          const el = elements[0];
          chart.tooltip.setActiveElements(
            [{ datasetIndex: el.datasetIndex, index: el.index }],
            { x: (e as any).x ?? 0, y: (e as any).y ?? 0 },
          );
        } else {
          chart.tooltip.setActiveElements([], { x: 0, y: 0 });
        }
        chart.update("none");
      },
      plugins: {
        legend: {
          position: "bottom",
          labels: {
            color: colors.legendLabel,
            boxWidth: 12,
            boxHeight: 12,
            usePointStyle: true,
            pointStyle: "circle",
            padding: 16,
            font: { family: "Inter", size: 11 },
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
          titleFont: { family: "Space Grotesk", size: 13, weight: 600 as const },
          bodyFont: { family: "Inter", size: 12 },
          callbacks: {
            label: (ctx: TooltipItem<ChartKind>) => {
              const ds = ctx.dataset as FancyDataset;
              const parsed = ctx.parsed as { y?: number } | number;
              const v = typeof parsed === "object" ? (parsed.y ?? 0) : parsed;
              return ` ${ds.label}: ${fmt(Number(v), currencyCode)} / ${ds.unit?.replace("USD", currencyCode) ?? ""}`;
            },
          },
        },
        mobileChartInteractions: {},
      },
      scales: {
        x: {
          grid: { color: colors.xGrid },
          border: { color: colors.xBorder },
          ticks: {
            color: colors.xTicks,
            font: { family: "Inter", size: 11 },
          },
        },
        yOil: axisOpts("oil", t("forecast.oilHeader", { currency: currencyCode, unit: "bbl" }), "#f5b840"),
        yElec: axisOpts(
          "electricity",
          t("forecast.electricityHeader", { currency: currencyCode, unit: energyLabel(energyUnit) }),
          "#2dd4bf",
        ),
        yWater: axisOpts(
          "water",
          t("forecast.waterHeader", { currency: currencyCode, unit: waterLabel(lengthUnit) }),
          "#38bdf8",
        ),
      },
    },
  } as unknown as ChartConfiguration<ChartKind, number[], string>;
}

/* ------------------------------------------------------------------ */

interface CommodityCardProps {
  commodity: Commodity;
  today: ForecastPoint;
  horizonBand: ForecastPoint;
  live: LiveCommodityQuote | null;
  fetching: boolean;
  onFetch: () => void;
  regionLabel: string;
}

function CommodityCard({
  commodity,
  today,
  horizonBand,
  live,
  fetching,
  onFetch,
  regionLabel,
}: CommodityCardProps) {
  const { selectedCurrency, formatPrice } = useCurrency();
  const { lengthUnit, energyUnit } = useUnit();
  const { t } = useLanguage();
  const Icon = ICONS[commodity.id];
  const band = horizonBand[commodity.id];
  const todayBand = today[commodity.id];
  const conv = (v: number) =>
    commodity.id === "electricity"
      ? convertEnergy(v, energyUnit)
      : commodity.id === "water"
        ? convertWater(v, lengthUnit)
        : v;
  const unitSuffix =
    commodity.id === "electricity"
      ? energyLabel(energyUnit)
      : commodity.id === "water"
        ? waterLabel(lengthUnit)
        : "bbl";
  const delta = band.avg - todayBand.avg;
  const deltaPct = (delta / todayBand.avg) * 100;
  const up = delta >= 0;
  const flashCls = useFlash(conv(band.avg));
  const spotFlash = useFlash(conv(todayBand.avg));
  const hasLive = live !== null;

  // Commodity-aware accent colours for the "live" badge / button / price text.
  const liveBadgeClass =
    commodity.id === "oil"
      ? "rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-300"
      : commodity.id === "electricity"
        ? "rounded-full border border-teal-400/30 bg-teal-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-300"
        : "rounded-full border border-sky-400/30 bg-sky-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-300";
  const liveButtonClass =
    commodity.id === "oil"
      ? "flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2.5 text-xs font-semibold text-amber-200 transition-all hover:bg-amber-400/15 disabled:opacity-60"
      : commodity.id === "electricity"
        ? "flex w-full items-center justify-center gap-2 rounded-xl border border-teal-400/30 bg-teal-400/10 px-3 py-2.5 text-xs font-semibold text-teal-200 transition-all hover:bg-teal-400/15 disabled:opacity-60"
        : "flex w-full items-center justify-center gap-2 rounded-xl border border-sky-400/30 bg-sky-400/10 px-3 py-2.5 text-xs font-semibold text-sky-200 transition-all hover:bg-sky-400/15 disabled:opacity-60";
  const livePriceTextClass =
    commodity.id === "oil" ? "font-semibold text-amber-300" : commodity.id === "electricity" ? "font-semibold text-teal-300" : "font-semibold text-sky-300";

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-line bg-panel/70 p-5 transition-all duration-300 hover:border-line-strong hover:bg-panel">
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-30 blur-2xl transition-opacity group-hover:opacity-50"
        style={{ background: commodity.color }}
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/5 dark:border-white/5"
            style={{ background: `${commodity.color}18`, color: commodity.color }}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div>
            <p className="min-w-0 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{commodity.name}</p>
            <p className="text-[11px] text-slate-700 dark:text-slate-400">
              {selectedCurrency}/{unitSuffix} · {regionLabel}
            </p>
          </div>
        </div>
        {hasLive && (
          <span className={liveBadgeClass}>
            {t("forecast.live")}
          </span>
        )}
      </div>

      <p className={`relative mt-5 min-w-0 font-display text-3xl font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap overflow-hidden text-ellipsis ${flashCls}`}>
        {formatPrice(conv(band.avg), selectedCurrency)}
      </p>
      <p className="mt-1 text-xs text-slate-700 dark:text-slate-400">
        {t("forecast.avgForecast", { year: horizonBand.year })}{" "}
        <span className={`font-semibold text-slate-600 dark:text-slate-400 ${spotFlash}`}>
          {formatPrice(conv(todayBand.avg), selectedCurrency)}
        </span>
      </p>

      <div className="relative mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="rounded-xl border border-line bg-base/40 px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-400">{t("forecast.low")}</p>
          <p className="mt-0.5 font-display text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatPrice(conv(band.min), selectedCurrency)}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-base/40 px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-400">{t("forecast.high")}</p>
          <p className="mt-0.5 font-display text-sm font-semibold text-slate-800 dark:text-slate-100">
            {formatPrice(conv(band.max), selectedCurrency)}
          </p>
        </div>
      </div>

      <div className="relative mt-4 flex items-center justify-between gap-2 text-xs">
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
            up
              ? "bg-rose-400/10 text-rose-300"
              : "bg-emerald-400/10 text-emerald-300"
          }`}
        >
          {up ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
          {up ? "+" : "−"}
          {Math.abs(deltaPct).toFixed(1)}% {t("forecast.vsToday")}
        </span>
        <span className="text-slate-600">±{(commodity.maxVol * 100).toFixed(0)}% {t("forecast.vol10")}</span>
      </div>

      <div className="relative mt-4 border-t border-line pt-4">
        <button
          type="button"
          onClick={onFetch}
          disabled={fetching}
          className={liveButtonClass}
        >
          {fetching ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Waves className="h-3.5 w-3.5" />
          )}
          {fetching
            ? t("forecast.fetchingQuote")
            : live
              ? t("forecast.refetch", { name: commodity.name })
              : t("forecast.fetch", { name: commodity.name })}
        </button>
        {live && (
          <p className="mt-2 text-[11px] leading-relaxed text-slate-700 dark:text-slate-400">
            <span className={`min-w-0 block truncate ${livePriceTextClass}`}>
              {formatPrice(conv(live.price), selectedCurrency)}/{unitSuffix}
            </span>{" "}
            · {live.asOf} · {live.source} · {live.range}
          </p>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

interface ForecastToolProps {
  horizon: number;
  onHorizon: (h: number) => void;
  prices: Record<CommodityId, number>;
  points: ForecastPoint[];
  lastUpdated: Date;
  onRefresh: () => void;
  onFetchOil: () => void;
  onFetchElectricity: () => void;
  onFetchWater: () => void;
  oilFetching: boolean;
  electricityFetching: boolean;
  waterFetching: boolean;
  oilLive: LiveCommodityQuote | null;
  electricityLive: LiveCommodityQuote | null;
  waterLive: LiveCommodityQuote | null;
  isLive: boolean;
  streaming: boolean;
  onToggleLive: () => void;
  region: RegionId;
  onRegion: (r: RegionId) => void;
}

export default function ForecastTool({
  horizon,
  onHorizon,
  prices,
  points,
  lastUpdated,
  onRefresh,
  onFetchOil,
  onFetchElectricity,
  onFetchWater,
  oilFetching,
  electricityFetching,
  waterFetching,
  oilLive,
  electricityLive,
  waterLive,
  isLive,
  streaming,
  onToggleLive,
  region,
  onRegion,
}: ForecastToolProps) {
  const { selectedCurrency, formatPrice } = useCurrency();
  const { lengthUnit, energyUnit } = useUnit();
  const { t, language } = useLanguage();
  const [chartType, setChartType] = useState<ChartKind>("line");
  const [showBands, setShowBands] = useState(true);
  const [assumptionsOpen, setAssumptionsOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [spin, setSpin] = useState(false);
  const [exportFlash, setExportFlash] = useState(false);
  const [announce, setAnnounce] = useState("");
  const [alerts, setAlerts] = useState<PriceAlert[]>([]);
  const [alertFormOpen, setAlertFormOpen] = useState(false);

  const handleAddAlert = (alert: PriceAlert) => {
    setAlerts((prev) => [...prev, alert]);
    setAlertFormOpen(false);
  };

  const handleDismissAlert = (commodity: string, region: string) => {
    setAlerts((prev) =>
      prev.map((a) =>
        a.commodity === commodity && a.region === region
          ? { ...a, status: "dismissed" as const }
          : a,
      ),
    );
  };
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Chart.js generics are strict across mixed line/bar configs — keep loose.
  const chartRef = useRef<Chart | null>(null);
  const sliderRef = useRef<HTMLInputElement>(null);

  const today = points[0];
  const horizonBand = points[points.length - 1];
  const regionProfile = regionById(region);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();
    chartRef.current = null;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const isDark = document.documentElement.classList.contains("dark");
    chartRef.current = new Chart(
      ctx,
      buildConfig(chartType, points, showBands, formatPrice, selectedCurrency, lengthUnit, energyUnit, t, isDark),
    );
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartType, formatPrice, selectedCurrency, lengthUnit, energyUnit, t]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    chart.data.labels = points.map((p) => p.label);
    chart.data.datasets = buildDatasets(points, chartType, showBands, lengthUnit, energyUnit, t);
    // Refresh axis ranges
    const isDark = document.documentElement.classList.contains("dark");
    const cfg = buildConfig(
      chartType,
      points,
      showBands,
      formatPrice,
      selectedCurrency,
      lengthUnit,
      energyUnit,
      t,
      isDark,
    );
    if (chart.options.scales) {
      chart.options.scales = cfg.options?.scales;
    }
    chart.update();
  }, [points, chartType, showBands, formatPrice, selectedCurrency, lengthUnit, energyUnit, t]);

  useEffect(() => {
    setAnnounce(
      t("forecast.announce", {
        region: regionProfile.name,
        horizon,
        start: START_YEAR,
        end: START_YEAR + horizon,
      }),
    );
  }, [horizon, regionProfile.name, t]);

  useEffect(() => {
    const onPng = () => {
      const chart = chartRef.current;
      if (!chart) return;
      const url = chart.toBase64Image("image/png", 1);
      const a = document.createElement("a");
      a.href = url;
      a.download = `tecnoindicator-forecast-${region}-${horizon}y.png`;
      a.click();
      setExportFlash(true);
      window.setTimeout(() => setExportFlash(false), 1800);
    };
    const onCsv = () =>
      downloadFile(
        `tecnoindicator-forecast-${region}-${horizon}y.csv`,
        buildCSV(points, region),
        "text/csv;charset=utf-8",
      );
    const onMd = () =>
      downloadFile(
        `tecnoindicator-forecast-${region}-${horizon}y.md`,
        buildMarkdown(points, region),
        "text/markdown;charset=utf-8",
      );
    window.addEventListener(EVENTS.EXPORT_PNG, onPng);
    window.addEventListener(EVENTS.EXPORT_CSV, onCsv);
    window.addEventListener(EVENTS.EXPORT_MD, onMd);
    return () => {
      window.removeEventListener(EVENTS.EXPORT_PNG, onPng);
      window.removeEventListener(EVENTS.EXPORT_CSV, onCsv);
      window.removeEventListener(EVENTS.EXPORT_MD, onMd);
    };
  }, [points, horizon, region]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/") return;
      const tag = (document.activeElement?.tagName ?? "").toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || tag === "button") return;
      e.preventDefault();
      document.getElementById("forecast")?.scrollIntoView({ behavior: "smooth" });
      window.setTimeout(() => sliderRef.current?.focus(), 450);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const handleRefresh = () => {
    setSpin(true);
    onRefresh();
    window.setTimeout(() => setSpin(false), 750);
  };

  const exportPng = () => {
    const chart = chartRef.current;
    if (!chart) return;
    const url = chart.toBase64Image("image/png", 1);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tecnoindicator-forecast-${region}-${horizon}y.png`;
    a.click();
    setExportFlash(true);
    window.setTimeout(() => setExportFlash(false), 1800);
  };

  const exportCsv = () =>
    downloadFile(
      `tecnoindicator-forecast-${region}-${horizon}y.csv`,
      buildCSV(points, region),
      "text/csv;charset=utf-8",
    );

  const exportMd = () =>
    downloadFile(
      `tecnoindicator-forecast-${region}-${horizon}y.md`,
      buildMarkdown(points, region),
      "text/markdown;charset=utf-8",
    );

  const fillPct = ((horizon - 1) / 9) * 100;

  return (
    <section id="forecast" className="relative scroll-mt-20 py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        {/* heading */}
        <Reveal>
          <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
                {t("forecast.eyebrow")}
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                {t("forecast.title")}
              </h2>
            </div>
          </div>
        </Reveal>

        {/* live bar */}
        <Reveal delay={60}>
          <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-line bg-panel/60 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  streaming
                    ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                    : "border-line bg-panel/5 text-slate-600 dark:text-slate-400"
                }`}
              >
                {streaming && (
                  <span className="relative flex h-2 w-2">
                    <span className="ping-ring absolute inline-flex h-full w-full rounded-full bg-emerald-400" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400 pulse-dot" />
                  </span>
                )}
                {streaming ? t("forecast.live") : t("forecast.paused")}
              </span>
              <span className="text-xs text-slate-700 dark:text-slate-400">
                <span suppressHydrationWarning>{fmtTime(now)}</span> · {t("forecast.updShort")}{" "}
                <span suppressHydrationWarning>{fmtTime(lastUpdated)}</span>
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onToggleLive}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel/5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:border-line-strong"
              >
                {isLive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {isLive ? t("forecast.pauseFeed") : t("forecast.resumeFeed")}
              </button>
              <button
                type="button"
                onClick={handleRefresh}
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel/5 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors hover:border-line-strong"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${spin ? "spin-once" : ""}`} />
                {t("forecast.refresh")}
              </button>
              <button
                type="button"
                onClick={onFetchWater}
                disabled={waterFetching}
                className="inline-flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/10 px-3 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-400/15 disabled:opacity-60"
              >
                {waterFetching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Waves className="h-3.5 w-3.5" />
                )}
                {waterFetching ? t("forecast.fetchingWater") : t("forecast.fetchWater")}
              </button>
            </div>
          </div>
        </Reveal>

        {/* region + horizon controls */}
        <Reveal delay={90}>
          <div className="mb-6 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
            <div className="mb-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t("forecast.evalRegion")}</p>
                <p className="text-xs text-slate-700 dark:text-slate-400">{localizeRegion(regionProfile, language).blurb}</p>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onRegion("global")}
                  aria-pressed={region === "global"}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                    region === "global"
                      ? "border-teal-400/50 bg-teal-400/15 text-teal-200"
                      : "border-line bg-panel/3 text-slate-600 dark:text-slate-100 hover:border-line-strong hover:text-slate-800 dark:text-slate-100"
                  }`}
                >
                  🌐 {t("forecast.global")}
                </button>
                {EVAL_REGIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onRegion(r.id)}
                    aria-pressed={region === r.id}
                    className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                      region === r.id
                        ? "border-teal-400/50 bg-teal-400/15 text-teal-200"
                        : "border-line bg-panel/3 text-slate-600 dark:text-slate-100 hover:border-line-strong hover:text-slate-800 dark:text-slate-100"
                    }`}
                  >
                    {r.flag} {r.short}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{t("forecast.horizon")}</p>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-400">
                  <span className="font-display text-2xl font-bold text-teal-400 dark:text-teal-300">{horizon}</span>{" "}
                  {horizon === 1 ? t("forecast.year") : t("forecast.years")} · {START_YEAR} → {START_YEAR + horizon}
                </p>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t("forecast.pressKey")}{" "}
                <kbd className="rounded border border-line bg-base px-1.5 py-0.5 font-mono text-slate-600 dark:text-slate-400">/</kbd>{" "}
                {t("forecast.focusSlider")}
              </p>
            </div>

            <input
              ref={sliderRef}
              type="range"
              min={1}
              max={10}
              step={1}
              value={horizon}
              onChange={(e) => onHorizon(Number(e.target.value))}
              className="slider mt-4"
              style={{ ["--fill" as string]: `${fillPct}%` }}
              aria-label={t("forecast.horizonAria")}
              aria-valuetext={t("forecast.horizonValue", { horizon, start: START_YEAR, end: START_YEAR + horizon })}
            />

            <div className="mt-2 flex justify-between px-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-400">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => onHorizon(y)}
                  aria-label={t("forecast.setHorizon", { years: y })}
                  className={`transition-colors ${
                    y === horizon ? "text-teal-400 dark:text-teal-300" : "hover:text-slate-600 dark:text-slate-400"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {QUICK_HORIZONS.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => onHorizon(y)}
                  aria-pressed={horizon === y}
                  className={`rounded-lg border px-4 py-1.5 text-xs font-semibold transition-all duration-200 ${
                    horizon === y
                      ? "border-teal-400/50 bg-teal-400/15 text-teal-200"
                      : "border-line bg-panel/3 text-slate-600 dark:text-slate-100 hover:border-line-strong hover:text-slate-800 dark:text-slate-100"
                  }`}
                >
                  {y}y
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        {/* commodity cards */}
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {COMMODITIES.map((c, i) => {
            const liveByCommodity: Record<CommodityId, LiveCommodityQuote | null> = {
              oil: oilLive,
              electricity: electricityLive,
              water: waterLive,
            };
            const fetchingByCommodity: Record<CommodityId, boolean> = {
              oil: oilFetching,
              electricity: electricityFetching,
              water: waterFetching,
            };
            const onFetchByCommodity: Record<CommodityId, () => void> = {
              oil: onFetchOil,
              electricity: onFetchElectricity,
              water: onFetchWater,
            };
            return (
              <Reveal key={c.id} delay={100 + i * 60}>
                <CommodityCard
                  commodity={{
                    ...c,
                    name:
                      region === "global"
                        ? c.name
                        : c.id === "oil"
                          ? `${localizeRegion(regionProfile, language).oilMarker} Oil`
                          : `${regionProfile.short} ${c.short}`,
                  }}
                  today={today}
                  horizonBand={horizonBand}
                  live={liveByCommodity[c.id]}
                  fetching={fetchingByCommodity[c.id]}
                  onFetch={onFetchByCommodity[c.id]}
                  regionLabel={regionProfile.short}
                />
              </Reveal>
            );
          })}
        </div>

        {/* chart */}
        <Reveal delay={160}>
          <div
            className={`mt-6 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6 ${exportFlash ? "export-pulse" : ""}`}
          >
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t("forecast.trajectories", { region: `${localizeRegion(regionProfile, language).flag} ${localizeRegion(regionProfile, language).name}` })}
                </h3>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-400">
                  {chartType === "line" && showBands
                    ? t("forecast.chartLine")
                    : chartType === "line"
                      ? t("forecast.chartLineOnly")
                      : t("forecast.chartBar")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg border border-line bg-base/50 p-0.5">
                  {(["line", "bar"] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setChartType(kind)}
                      aria-pressed={chartType === kind}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-semibold capitalize transition-all duration-200 ${
                        chartType === kind
                          ? "bg-teal-400 text-slate-950 shadow-[0_0_16px_rgba(45,212,191,0.35)]"
                          : "text-slate-600 dark:text-slate-100 hover:text-slate-800 dark:text-slate-100"
                      }`}
                    >
                      {kind === "line" ? t("forecast.typeLine") : t("forecast.typeBar")}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowBands((v) => !v)}
                  disabled={chartType === "bar"}
                  className="flex items-center gap-2 rounded-lg border border-line bg-panel/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:border-line-strong disabled:opacity-40"
                >
                  <span
                    className={`h-2 w-2 rounded-full ${showBands ? "bg-teal-400" : "bg-slate-600"}`}
                  />
                  {t("forecast.bands")}
                </button>
                <button
                  type="button"
                  onClick={exportPng}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:border-oil/40 hover:text-oil"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  PNG
                </button>
              </div>
            </div>
            <div className="h-[340px] w-full sm:h-[400px]">
              <canvas ref={canvasRef} aria-label={t("forecast.chartAria")} />
            </div>
          </div>
        </Reveal>

        {/* table */}
        <Reveal delay={200}>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-panel/60">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{t("forecast.tableTitle")}</h3>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-400">
                  {t("forecast.tableDesc", { currency: selectedCurrency, region: localizeRegion(regionProfile, language).name })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={exportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:border-water/40 hover:text-water"
                >
                  <FileText className="h-3.5 w-3.5" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={exportMd}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-panel/5 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 transition-colors hover:border-teal-400/40 hover:text-teal-600 dark:hover:text-teal-300"
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  MD
                </button>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line bg-base/40 text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-400">
                    <th className="px-5 py-3 font-semibold sm:px-6" rowSpan={2}>
                      {t("forecast.thYear")}
                    </th>
                    <th
                      className="px-3 py-2 text-center font-semibold"
                      colSpan={3}
                      style={{ color: "#f5b840" }}
                    >
                      {t("forecast.oilHeader", { currency: selectedCurrency, unit: "bbl" })}
                    </th>
                    <th
                      className="px-3 py-2 text-center font-semibold"
                      colSpan={3}
                      style={{ color: "#2dd4bf" }}
                    >
                      {t("forecast.electricityHeader", { currency: selectedCurrency, unit: energyLabel(energyUnit) })}
                    </th>
                    <th
                      className="px-3 py-2 text-center font-semibold"
                      colSpan={3}
                      style={{ color: "#38bdf8" }}
                    >
                      {t("forecast.waterHeader", { currency: selectedCurrency, unit: waterLabel(lengthUnit) })}
                    </th>
                  </tr>
                  <tr className="border-b border-line bg-base/20 text-[10px] uppercase tracking-wider text-slate-600 dark:text-slate-400">
                    {(["avg", "low", "high", "avg", "low", "high", "avg", "low", "high"] as const).map(
                      (h, i) => (
                        <th key={`${h}-${i}`} className="px-3 py-2 text-center font-medium">
                          {h === "avg" ? t("forecast.avg") : h === "low" ? t("forecast.low") : t("forecast.high")}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {points.map((p, idx) => (
                    <tr
                      key={p.year}
                      className={`border-b border-line/60 transition-colors hover:bg-panel/3 ${
                        idx === 0 ? "bg-teal-400/10" : ""
                      }`}
                    >
                      <td className="px-5 py-3 font-display font-semibold text-slate-900 dark:text-slate-100 sm:px-6">
                        {p.year}
                        {idx === 0 && (
                          <span className="ml-2 rounded-full border border-teal-400/30 bg-teal-400/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-400 dark:text-teal-300">
                            {t("forecast.today")}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-800 dark:text-slate-100">
                        {formatPrice(p.oil.avg, selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(p.oil.min, selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(p.oil.max, selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-800 dark:text-slate-100">
                        {formatPrice(convertEnergy(p.electricity.avg, energyUnit), selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(convertEnergy(p.electricity.min, energyUnit), selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(convertEnergy(p.electricity.max, energyUnit), selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-800 dark:text-slate-100">
                        {formatPrice(convertWater(p.water.avg, lengthUnit), selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(convertWater(p.water.min, lengthUnit), selectedCurrency)}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums text-slate-700 dark:text-slate-400">
                        {formatPrice(convertWater(p.water.max, lengthUnit), selectedCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>

        {/* assumptions */}
        <Reveal delay={220}>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-panel/50">
            <button
              type="button"
              onClick={() => setAssumptionsOpen((v) => !v)}
              aria-expanded={assumptionsOpen}
              className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-panel/3 sm:px-7"
            >
              <span className="flex items-center gap-3">
                <Info className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {t("forecast.assumptions")}
                </span>
              </span>
              <ChevronRight
                className={`h-4 w-4 text-slate-700 dark:text-slate-100 transition-transform ${assumptionsOpen ? "rotate-90" : ""}`}
              />
            </button>
            {assumptionsOpen && (
              <div className="border-t border-line px-6 py-6 text-sm leading-relaxed text-slate-600 dark:text-slate-400 sm:px-7">
                <p>
                  {t("forecast.methodIntro")}
                </p>
                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  {[
                    {
                      t: t("forecast.card1Title"),
                      f: "avg(t) = base × (1+CAGR)^t",
                      d: t("forecast.card1Desc"),
                    },
                    {
                      t: t("forecast.card2Title"),
                      f: "band(t) = avg(t) × (1 ± σ·√(t/10))",
                      d: t("forecast.card2Desc"),
                    },
                    {
                      t: t("forecast.card3Title"),
                      f: "adj(t) = 1 + Σ driftᵢ × (t/10)",
                      d: t("forecast.card3Desc"),
                    },
                  ].map((b) => (
                    <div key={b.f} className="rounded-xl border border-line bg-base/40 p-4">
                      <p className="text-xs font-semibold text-teal-400 dark:text-teal-300">{b.t}</p>
                      <p className="mt-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">{b.f}</p>
                      <p className="mt-2 text-xs text-slate-700 dark:text-slate-400">{b.d}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-xs">
<thead>
                      <tr className="border-b border-line text-slate-700 dark:text-slate-400">
                        <th className="py-2 pr-4 font-semibold">{t("forecast.thCommodity")}</th>
                        <th className="py-2 pr-4 font-semibold">{t("forecast.thBase")}</th>
                        <th className="py-2 pr-4 font-semibold">{t("forecast.thCagr")}</th>
                        <th className="py-2 pr-4 font-semibold">{t("forecast.thSigma")}</th>
                        <th className="py-2 font-semibold">{t("forecast.thReference")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {COMMODITIES.map((c) => (
                        <tr key={c.id} className="border-b border-line/50 text-slate-600 dark:text-slate-400">
                          <td className="py-2.5 pr-4 font-medium">{c.name}</td>
                          <td className="py-2.5 pr-4 tabular-nums">
                            {formatPrice(prices[c.id], selectedCurrency)} / {c.unit.replace("USD", selectedCurrency)}
                          </td>
                          <td className="py-2.5 pr-4">+{(c.cagr * 100).toFixed(1)}%</td>
                          <td className="py-2.5 pr-4">±{(c.maxVol * 100).toFixed(0)}%</td>
                          <td className="py-2.5 text-slate-700 dark:text-slate-400">
                            {c.id === "oil"
                              ? "EIA · ICE Brent"
                              : c.id === "electricity"
                              ? "GlobalPetrolPrices · IEA"
                              : "UN-Water · GWI"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                  <p className="mt-5 text-xs text-slate-700 dark:text-slate-400">
                    {t("forecast.liveFeedNote")}
                  </p>
              </div>
            )}
          </div>
        </Reveal>

        {/* alerts */}
        <Reveal delay={240}>
          <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-panel/60">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-6 py-5 sm:px-7">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
                  {t("alert.eyebrow")}
                </p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                  {t("alert.title")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setAlertFormOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-xl border border-teal-400/40 bg-teal-400/10 px-4 py-2 text-xs font-semibold text-teal-200 transition-colors hover:bg-teal-400/15"
              >
                <Plus className="h-3.5 w-3.5" />
                {t("alert.formTitle")}
              </button>
            </div>

            <div className="px-6 py-5 sm:px-7">
              <AlertsPanel alerts={alerts} onDismiss={handleDismissAlert} />
              {alertFormOpen && <div className="mt-4"><AlertRuleForm onSaved={handleAddAlert} /></div>}
            </div>
          </div>
        </Reveal>

        {/* disclaimer */}
        <div className="mt-6 flex gap-3 rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs leading-relaxed text-amber-900/80 dark:text-amber-100/80">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p>
            <span className="font-semibold text-amber-200">{t("forecast.disclaimerLabel")}</span>{" "}
            {t("forecast.disclaimer")}
          </p>
        </div>

        <p className="sr-only" aria-live="polite">
          {announce}
        </p>
        <p className="mt-4 text-center text-[11px] text-slate-600">
          {t("forecast.lastUpdated")} <span suppressHydrationWarning>{fmtTime(lastUpdated)}</span>. {t("common.modelNote")}
        </p>
      </div>
    </section>
  );
}
