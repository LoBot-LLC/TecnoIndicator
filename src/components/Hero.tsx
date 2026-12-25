"use client";

import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  Droplets,
  Fuel,
  Globe2,
  Radio,
  Zap,
} from "lucide-react";
import Reveal from "./Reveal";
import Ticker from "./Ticker";
import { useCurrency } from "../context/CurrencyContext";
import { useUnit } from "../context/UnitContext";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n/dictionaries";
import { energyLabel, waterLabel } from "../lib/units";
import {
  COMMODITIES,
  fmtFullDate,
  generateForecast,
  START_YEAR,
  type CommodityId,
  type ForecastPoint,
  type LiveCommodityQuote,
} from "../lib/model";

function forecastPath(
  points: ForecastPoint[],
  id: CommodityId,
  width: number,
  height: number,
  yMin: number,
  yMax: number,
): string {
  const padTop = height * 0.12;
  const padBottom = height * 0.14;
  const plotHeight = height - padTop - padBottom;
  const range = yMax - yMin || 1;
  const last = Math.max(points.length - 1, 1);
  let d = "";
  for (let i = 0; i < points.length; i++) {
    const x = (i / last) * width;
    const y = height - padBottom - ((points[i][id].avg - yMin) / range) * plotHeight;
    d += `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}

function LivePrice({ value }: { value: number }) {
  const { selectedCurrency, formatPrice } = useCurrency();
  return (
    <span className={`font-display text-lg font-semibold tabular-nums text-slate-900 dark:text-white `}>
      {formatPrice(value, selectedCurrency)}
    </span>
  );
}

const STATS: Array<{ value: string; labelKey: TranslationKey }> = [
  { value: "3", labelKey: "hero.statCommodities" },
  { value: "5", labelKey: "hero.statRegions" },
  { value: "10", labelKey: "hero.statHorizon" },
  { value: "12", labelKey: "hero.statDrivers" },
];

interface HeroProps {
  prices: Record<CommodityId, number>;
  deltas: Record<CommodityId, number>;
  oilLive?: LiveCommodityQuote | null;
  electricityLive?: LiveCommodityQuote | null;
  waterLive?: LiveCommodityQuote | null;
  points?: ForecastPoint[];
  /** Forecast horizon in years; drives the x-axis extent and trajectory label. */
  horizon?: number;
}

export default function Hero({
  prices,
  deltas,
  oilLive,
  electricityLive,
  waterLive,
  points: pointsProp,
  horizon: horizonProp,
}: HeroProps) {
  const { selectedCurrency } = useCurrency();
  const { lengthUnit, energyUnit } = useUnit();
  const { t } = useLanguage();

  const today = new Date();
  const horizon = horizonProp ?? 10;
  const forecastPoints =
    pointsProp ?? generateForecast(prices, horizon, 0, "global");
  const allAvgs: number[] = [];
  for (const p of forecastPoints) {
    for (const c of COMMODITIES) {
      const avg = p[c.id].avg;
      if (Number.isFinite(avg)) {
        allAvgs.push(avg);
      }
    }
  }
  const yMin = allAvgs.length ? Math.min(...allAvgs) : 0;
  const yMax = allAvgs.length ? Math.max(...allAvgs) : 1;
  const hasData = allAvgs.length > 0 && Number.isFinite(yMin) && Number.isFinite(yMax);

  const commodityRows: Array<{
    id: CommodityId;
    name: string;
    unit: string;
    icon: typeof Fuel;
    color: string;
    decimals: number;
  }> = [
    { id: "oil", name: t("hero.brent"), unit: `${selectedCurrency}/bbl`, icon: Fuel, color: "#f5b840", decimals: 2 },
    {
      id: "electricity",
      name: t("hero.electricity"),
      unit: `${selectedCurrency}/${energyLabel(energyUnit)}`,
      icon: Zap,
      color: "#2dd4bf",
      decimals: 1,
    },
    {
      id: "water",
      name: t("hero.water"),
      unit: `${selectedCurrency}/${waterLabel(lengthUnit)}`,
      icon: Droplets,
      color: "#22d3ee",
      decimals: 2,
    },
  ];

  // Pointer-driven 3D tilt for the snapshot card (desktop, fine pointers,
  // motion allowed). The `.tilt` transform is retired under reduced-motion
  // in globals.css, and --rx/--ry are cleared on leave.
  const handleTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    el.style.setProperty("--ry", `${(px - 0.5) * 7}deg`);
    el.style.setProperty("--rx", `${(0.5 - py) * 7}deg`);
    el.style.setProperty("--mx", `${px * 100}%`);
    el.style.setProperty("--my", `${py * 100}%`);
  };
  const resetTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg");
    e.currentTarget.style.setProperty("--ry", "0deg");
  };

  return (
    <section className="relative overflow-hidden">
      {/* Atmosphere + reading layer live in the root layout (fixed stage);
          the copy column additionally gets a page-coloured halo. */}
      <div className="reading-text relative mx-auto grid max-w-7xl gap-12 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.15fr_0.95fr] lg:gap-10 lg:pb-20 lg:pt-20">
        {/* Copy */}
        <div>
          <Reveal>
            <div className="glass-soft inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-teal-700 dark:text-teal-200">
              <span className="relative flex h-2 w-2">
                <span className="ping-ring absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-teal-400 pulse-dot" />
              </span>
              {t("hero.liveBadge")}
            </div>
          </Reveal>

          <Reveal delay={80}>
            <h1 className="display-lg mt-6 text-slate-900 dark:text-white">
              LoBot{" "}
              <span className="serif-accent text-gradient">TecnoIndicator</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-500 sm:text-lg">
              {t("hero.leadStart")}{" "}
              <span className="font-medium text-oil">{t("hero.leadOil")}</span>,{" "}
              <span className="font-medium text-elec">{t("hero.leadElec")}</span> {t("hero.leadAnd")}{" "}
              <span className="font-medium text-water">{t("hero.leadWater")}</span> {t("hero.leadEnd")}
            </p>
          </Reveal>

<Reveal delay={140}>
            <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-slate-600 dark:text-slate-500" />
                <span suppressHydrationWarning>{fmtFullDate(today)}</span>
              </span>
              <span className="hidden h-1 w-1 rounded-full bg-slate-300 dark:bg-slate-600 sm:inline-block" />
                <span className="inline-flex items-center gap-2">
                  <Globe2 className="h-4 w-4 text-slate-600 dark:text-slate-500" />
                  {t("hero.allFigures", { currency: selectedCurrency })}
                </span>
            </div>
          </Reveal>

          <Reveal delay={180}>
            <div className="mt-8 flex flex-wrap gap-3">
              <a
                href="#forecast"
                className="inline-flex items-center gap-2 rounded-full bg-brand-400 px-5 py-3 text-sm font-semibold text-slate-900 shadow-[0_0_28px_rgba(45,212,191,0.35)] transition-all duration-300 ease-out-expo hover:-translate-y-0.5 hover:bg-brand-300"
              >
                {t("hero.startForecast")}
                <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#regions"
                className="glass-soft inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-slate-800 transition-all duration-300 ease-out-expo hover:-translate-y-0.5 hover:border-brand-400/40 dark:text-slate-100"
              >
                {t("hero.evaluateRegions")}
              </a>
              <a
                href="#factors"
                className="inline-flex items-center gap-2 rounded-full border border-transparent px-4 py-3 text-sm font-semibold text-slate-600 transition-colors hover:text-teal-600 dark:text-slate-500 dark:hover:text-teal-200"
              >
                {t("hero.exploreDrivers")}
                <ChevronDown className="h-4 w-4" />
              </a>
            </div>
          </Reveal>

          <Reveal delay={220}>
            <div className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {STATS.map((s) => (
                <div
                  key={s.labelKey}
                  className="glass-soft rounded-2xl px-4 py-4"
                >
                  <p className="font-display text-2xl text-slate-900 dark:text-white">{s.value}</p>
                  <p className="mt-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-slate-600 dark:text-slate-400">
                    {t(s.labelKey)}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>

        {/* Dashboard preview */}
        <Reveal delay={120} className="lg:pt-4">
          <div
            className="glass tilt edge-glow rounded-[1.75rem] p-5 sm:p-6"
            onPointerMove={handleTilt}
            onPointerLeave={resetTilt}
          >
            <div className="sheen" aria-hidden="true" />
            <div className="tilt-inner relative">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-600 dark:text-slate-500">
                  {t("hero.marketSnapshot")}
                </p>
                <p className="mt-1 font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t("hero.liveFeed")}
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
                <Radio className="h-3 w-3" />
                {t("forecast.live")}
              </div>
            </div>

            {/* projected chart */}
            <div className="mt-5 overflow-hidden rounded-2xl border border-line bg-base/60 p-3">
              <svg viewBox="0 0 560 180" className="h-36 w-full" aria-hidden="true">
                {[36, 72, 108, 144].map((gy) => (
                  <line
                    key={gy}
                    x1="0"
                    x2="560"
                    y1={gy}
                    y2={gy}
                    stroke="rgba(148,163,184,0.08)"
                    className="dark:stroke-slate-700/20"
                  />
                ))}
                {hasData && (
                  <>
                    <path
                      d={forecastPath(forecastPoints, "oil", 560, 180, yMin, yMax)}
                      fill="none"
                      stroke="#f5b840"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                    <path
                      d={forecastPath(forecastPoints, "electricity", 560, 180, yMin, yMax)}
                      fill="none"
                      stroke="#2dd4bf"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      opacity="0.9"
                    />
                    <path
                      d={forecastPath(forecastPoints, "water", 560, 180, yMin, yMax)}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="2"
                      strokeLinecap="round"
                      opacity="0.85"
                    />
                  </>
                )}
              </svg>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-600 dark:text-slate-500">
                <span suppressHydrationWarning>{START_YEAR}</span>
                <span>{t("hero.trajectory", { years: horizon })}</span>
                <span suppressHydrationWarning>{START_YEAR + horizon}</span>
              </div>
            </div>

            {/* rows */}
            <div className="mt-4 space-y-2.5">
              {commodityRows.map((r) => {
                const Icon = r.icon;
                const liveQuote = r.id === "oil" ? oilLive : r.id === "electricity" ? electricityLive : waterLive;
                return (
                  <div
                    key={r.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-panel/3 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/5 dark:border-slate-600/5"
                        style={{ background: `${r.color}18`, color: r.color }}
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{r.name}</p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-500">{r.unit}</p>
                      </div>
                    </div>
                    <LivePrice value={liveQuote?.price ?? prices[r.id]} />
                  </div>
                );
              })}
            </div>

            {/* Card footer note — kept in normal flow below the rows so it
                can never overlap the Water row (absolute positioning is
                removed from flow; see .github/skills/SKILL.md §7). */}
            <div className="mt-4 flex">
              <span className="inline-flex max-w-full items-center rounded-full border border-line bg-panel px-3 py-1.5 text-[11px] font-medium text-slate-600 shadow-sm dark:text-slate-500">
                {t("hero.floatBadge")}
              </span>
            </div>
            </div>
          </div>
        </Reveal>
      </div>

      <Ticker prices={prices} deltas={deltas} />
    </section>
  );
}
