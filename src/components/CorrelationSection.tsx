"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Reveal from "./Reveal";
import {
  COMMODITIES,
  EVAL_REGIONS,
  FACTORS,
  REGIONAL_FACTORS,
  hexToRgba,
  type CommodityId,
  type Factor,
  type RegionId,
} from "@/lib/model";
import {
  computeCorrelationMatrix,
  computeFactorRegionCorrelation,
  type CorrelationCell,
} from "@/lib/correlation";
import { REGIONS } from "@/lib/model";
import { useLanguage } from "@/i18n/LanguageContext";

interface CorrelationSectionProps {
  horizon: number;
  region: RegionId;
  onRegion: (r: RegionId) => void;
  globalFactors?: Factor[];
  regionalFactors?: Record<string, Factor[]>;
  prices?: Record<CommodityId, number>;
}

const DEFAULT_PRICES: Record<CommodityId, number> = {
  oil: 104.86,
  electricity: 166,
  water: 2.5,
};

function factorPool(props: CorrelationSectionProps): Factor[] {
  const fromState: Factor[] = [
    ...(props.globalFactors ?? []),
    ...Object.values(props.regionalFactors ?? {}).flat(),
  ];
  if (fromState.length > 0) {
    const seen = new Set<string>();
    return fromState.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
  }
  return [...FACTORS, ...Object.values(REGIONAL_FACTORS).flat()];
}

export default function CorrelationSection(props: CorrelationSectionProps) {
  const { horizon, region } = props;
  const router = useRouter();
  const prices = props.prices ?? DEFAULT_PRICES;
  const { t } = useLanguage();

  const formatR = (r: number | null): string => (r === null ? t("correlation.na") : r.toFixed(2));

  const pool = useMemo(() => factorPool(props), [props.globalFactors, props.regionalFactors]);

  const topFactors = useMemo(
    () =>
      [...pool]
        .sort((a, b) => (b.importanceScore ?? 0) - (a.importanceScore ?? 0))
        .slice(0, 8),
    [pool],
  );

  const matrix = useMemo<CorrelationCell[]>(
    () =>
      horizon < 2
        ? []
        : computeCorrelationMatrix({ prices, horizon, region, factors: topFactors }).rows,
    [prices, horizon, region, topFactors],
  );

  const cellFor = (factorId: string, commodity: CommodityId): CorrelationCell | undefined =>
    matrix.find((c) => c.factorId === factorId && c.commodity === commodity);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCommodity, setSelectedCommodity] = useState<CommodityId | null>(null);
  const selectedFactor: Factor | undefined =
    topFactors.find((f) => f.id === selectedId) ?? topFactors[0];

  const detailCommodity = selectedCommodity ?? selectedFactor.commodities[0] ?? "oil";

  const detail = useMemo(() => {
    if (!selectedFactor) return [];
    return computeFactorRegionCorrelation(
      selectedFactor,
      EVAL_REGIONS.map((r) => r.id),
      detailCommodity,
      prices,
      Math.max(horizon, 2),
    );
  }, [selectedFactor, detailCommodity, prices, horizon]);

/** Navigation target for a correlation cell:
   *  - single-click: select the factor (no navigation)
   *  - double-click: open the region detail page for the factor's region
   *    (global scope → /region/global; otherwise stay in the same continent)
   */
  const navigateFactor = (): string =>
    region !== "global" ? `/region/${region}` : `/region/global`;

  return (
    <section id="correlations" className="relative scroll-mt-20 border-t border-line py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="mb-8 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
              {t("correlation.eyebrow")}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {t("correlation.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-500">
              {t("correlation.desc", { horizon, region })}
            </p>
          </div>
        </Reveal>

        {horizon < 2 || topFactors.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-600" aria-live="polite">
            {horizon < 2 ? t("correlation.needHorizon") : t("correlation.noFactors")}
          </p>
        ) : (
          <>
            <Reveal>
              <div className="overflow-x-auto rounded-2xl border border-line bg-panel/60">
                <div
                  role="grid"
                  aria-label={t("correlation.gridAria")}
                  aria-rowcount={topFactors.length + 1}
                  aria-colcount={COMMODITIES.length + 1}
                  className="w-full min-w-0"
                >
                  <div role="row" className="grid grid-cols-[repeat(4,1fr)] min-w-0 border-b border-line bg-base/40">
                    <div role="columnheader" className="min-w-0 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-700 dark:text-slate-600">
                      {t("correlation.colFactor")}
                    </div>
                    {COMMODITIES.map((c) => (
                      <div
                        key={c.id}
                        role="columnheader"
                        className="min-w-0 px-4 py-3 text-center text-[11px] font-semibold uppercase tracking-wider"
                        style={{ color: c.color }}
                      >
                        {c.short}
                      </div>
                    ))}
                  </div>
                  {topFactors.map((f) => (
                    <div key={f.id} role="row" className="grid grid-cols-[repeat(4,1fr)] border-b border-line/60 last:border-0">
                      <div role="rowheader" className="min-w-0 truncate px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100" title={f.name}>
                        {f.name}
                      </div>
                      {COMMODITIES.map((c) => {
                        const cell = cellFor(f.id, c.id);
                        const r = cell?.r ?? null;
                        const active = selectedFactor?.id === f.id;
                        return (
                          <div key={c.id} role="gridcell" className="min-w-0 px-2 py-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => {
                              setSelectedId(f.id);
                              setSelectedCommodity(c.id);
                            }}
                              onDoubleClick={() => router.push(navigateFactor())}
                              aria-label={t("correlation.cellAria", { factor: f.name, commodity: c.short, r: formatR(r) })}
                              aria-pressed={active}
                              className={`w-full rounded-lg px-2 py-1.5 font-display text-xs font-bold tabular-nums transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60 ${
                                active ? "ring-2 ring-teal-400/60" : "hover:brightness-110"
                              }`}
                              style={{
                                background: hexToRgba(c.color, r === null ? 0.06 : Math.abs(r)),
                                color: r === null ? undefined : Math.abs(r) > 0.5 ? "var(--color-corr-text)" : undefined,
                              }}
                            >
                              {formatR(r)}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </Reveal>

            {selectedFactor && (
              <div className="mt-6 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6" aria-live="polite">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {t("correlation.detailTitle", { factor: selectedFactor.name })}
                  <span className="ml-2 text-xs font-normal text-slate-500">
                    {t("correlation.vs", { commodity: detailCommodity.toUpperCase() })}
                  </span>
                </h3>
                <div className="mt-4 space-y-2">
                  {detail.map((d) => {
                    const meta = REGIONS.find((r) => r.id === d.regionId);
                    const pct = d.r === null ? 0 : Math.abs(d.r) * 100;
                    return (
                      <button
                        key={d.regionId}
                        type="button"
                        onClick={() => router.push(`/region/${d.regionId}`)}
                        aria-label={t("correlation.regionAria", { region: meta?.name ?? d.regionId, r: formatR(d.r) })}
                        className="group flex w-full items-center gap-3 rounded-xl border border-line bg-base/40 px-3 py-2 text-left transition-all hover:border-teal-400/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400/60"
                      >
                        <span className="w-28 shrink-0 text-xs font-semibold text-slate-700 dark:text-slate-600">
                          {meta?.flag} {meta?.name ?? d.regionId}
                        </span>
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                          <span
                            className="block h-full rounded-full bg-teal-400"
                            style={{ width: `${Math.round(pct)}%` }}
                          />
                        </span>
                        <span className="w-14 shrink-0 text-right font-display text-xs font-bold tabular-nums text-slate-900 dark:text-slate-100">
                          {formatR(d.r)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
