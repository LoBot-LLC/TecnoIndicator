"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ChevronDown, FileText, Play, ChevronUp, Trash2 } from "lucide-react";
import { useLanguage } from "@/i18n/LanguageContext";
import { LANGUAGES } from "@/i18n/dictionaries";
import {
  parsePositionsCSV,
  forwardPriceFromCurve,
  computeMTM,
  appendHistory,
  getHistory,
  fmtMTM,
  fmtQty,
  fmtRecordDate,
  type Position,
  type MTMRecord,
} from "@/lib/mtm";
import { commodityById, type CommodityId } from "@/lib/model";

const POSITIONS_KEY = "positions";

function getPositionsFromStorage(): Position[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(POSITIONS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((p): p is Position => {
      if (typeof p !== "object" || p === null) return false;
      const r = p as Record<string, unknown>;
      return (
        typeof r.id === "string" &&
        typeof r.commodity === "string" &&
        typeof r.contract === "string" &&
        typeof r.qty === "number" &&
        typeof r.counterparty === "string" &&
        typeof r.entity === "string" &&
        typeof r.createdAt === "string"
      );
    });
  } catch {
    return [];
  }
}

function savePositionsToStorage(positions: Position[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POSITIONS_KEY, JSON.stringify(positions));
  } catch {
    /* quota failure — fail silently */
  }
}

export default function PositionsPage() {
  const { language, setLanguage, t } = useLanguage();
  const [positions, setPositions] = useState<Position[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [runningIds, setRunningIds] = useState<Set<string>>(new Set());
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  // Load positions from localStorage on mount
  useEffect(() => {
    setPositions(getPositionsFromStorage());
  }, []);

  const handleImport = useCallback(
    async (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) return;

      setImportError(null);
      setImportSuccess(null);

      try {
        const text = await file.text();
        const newPositions = parsePositionsCSV(text);
        if (newPositions.length === 0) {
          setImportError("No valid positions found in CSV. Check headers: commodity, contract, qty, counterparty, entity");
          return;
        }

        setPositions((prev) => {
          const combined = [...prev, ...newPositions];
          savePositionsToStorage(combined);
          return combined;
        });

        setImportSuccess(`Imported ${newPositions.length} position(s).`);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : "Failed to parse CSV");
      } finally {
        event.target.value = "";
      }
    },
    []
  );

  const handleRemove = useCallback((id: string) => {
    setPositions((prev) => {
      const next = prev.filter((p) => p.id !== id);
      savePositionsToStorage(next);
      return next;
    });
    setExpandedId((prev) => (prev === id ? null : prev));
  }, []);

  const handleRunMTM = useCallback(async (position: Position) => {
    setRunningIds((prev) => new Set(prev).add(position.id));

    try {
      // Compute forward price for 12 months out
      const forwardPrice = forwardPriceFromCurve(position.commodity, 12);
      const fxRate = 1.0;
      const discountFactor = Math.exp(-0.05 * 1); // ~0.951229
      const mtm = computeMTM(position, forwardPrice, fxRate, discountFactor);

      const record: MTMRecord = {
        positionId: position.id,
        date: new Date().toISOString(),
        mtm,
        fxRate,
        discountFactor,
        forwardPrice,
        qty: position.qty,
      };

      appendHistory(position.id, record);
    } finally {
      setRunningIds((prev) => {
        const next = new Set(prev);
        next.delete(position.id);
        return next;
      });
    }
  }, []);

  const getLatestMTM = useCallback(
    (positionId: string): MTMRecord | null => {
      const history = getHistory(positionId);
      return history.length > 0 ? history[history.length - 1] : null;
    },
    []
  );

  const getCommodityLabel = (commodityId: CommodityId): string => {
    const c = commodityById(commodityId);
    return c.short;
  };

  const getCommodityColor = (commodityId: CommodityId): string => {
    const c = commodityById(commodityId);
    return c.color;
  };

  const formatNumber = (value: number): string => {
    return value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="min-h-screen bg-base/50 dark:bg-base/30 py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-slate-50 tracking-tight">
              {t('page.positions.title')}
            </h1>
            <div className="flex items-center gap-4">
              <Link href="/" className="text-slate-600 hover:text-slate-800 dark:hover:text-slate-300">
                {t('page.backToHome')}
              </Link>
              <select
                className="rounded-lg border border-line bg-panel/50 dark:bg-panel/30 px-2 py-1 text-sm"
                value={language}
                onChange={(e) => setLanguage(e.target.value as any)}
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {t(`page.language.${lang.code}`, { label: lang.label })}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="mt-2 text-slate-600 dark:text-slate-300">
            {t('page.positions.subtitle')}
          </p>
        </div>

        {/* Import Section */}
        <section className="mb-8 rounded-xl border border-line bg-panel/50 dark:bg-panel/30 p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-50 mb-4 flex items-center gap-2">
            <FileText className="h-5 w-5 text-teal-600 dark:text-teal-300" />
            {t('page.import.csv.title')}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
            {t('page.import.csv.required')} <code className="bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-teal-600 dark:text-teal-300 font-mono text-xs">{t('page.import.csv.optional')}</code>
            <br />
            {t('page.import.csv.commodities')}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={handleImport}
                className="sr-only"
                id="csv-import"
              />
              <span className="inline-flex items-center gap-2 rounded-lg border border-line bg-panel px-4 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100 transition-all hover:border-teal-400/50 hover:bg-teal-400/5 dark:hover:bg-teal-400/10">
                <FileText className="h-4 w-4 text-teal-600 dark:text-teal-300" />
                {t('page.import.csv.chooseFile')}
              </span>
            </label>

            {importError && (
              <div className="flex-1 rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-900/20 px-4 py-2.5 text-sm text-red-700 dark:text-red-300" role="alert">
                {importError}
              </div>
            )}

            {importSuccess && (
              <div className="flex-1 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/20 px-4 py-2.5 text-sm text-emerald-700 dark:text-emerald-300" role="status">
                {importSuccess}
              </div>
            )}
          </div>
        </section>

        {/* Positions Grid */}
        <section className="rounded-xl border border-line bg-panel/50 dark:bg-panel/30 shadow-sm overflow-hidden">
          {positions.length === 0 ? (
            <div className="py-16 px-6 text-center">
              <FileText className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-600 mb-4" />
              <h3 className="text-lg font-medium text-slate-900 dark:text-slate-50 mb-2">{t('page.positions.empty.title')}</h3>
              <p className="text-slate-600 dark:text-slate-400">{t('page.positions.empty.hint')}</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full" role="grid">
                <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-line">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Commodity
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Contract
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Qty
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Counterparty
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Entity
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Latest MTM
                    </th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {positions.map((position) => {
                    const latestMTM = getLatestMTM(position.id);
                    const isRunning = runningIds.has(position.id);
                    const hasHistory = getHistory(position.id).length > 0;
                    const isExpanded = expandedId === position.id;
                    const commodityColor = getCommodityColor(position.commodity);

                    return (
                      <React.Fragment key={position.id}>
                        <tr className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: commodityColor }}
                                aria-hidden="true"
                              />
                              <span className="font-medium text-slate-900 dark:text-slate-100 capitalize">
                                {getCommodityLabel(position.commodity)}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-slate-700 dark:text-slate-300 font-mono text-sm">
                            {position.contract || "—"}
                          </td>
                          <td className="px-4 py-4 text-right text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                            {fmtQty(position.qty)}
                          </td>
                          <td className="px-4 py-4 text-slate-700 dark:text-slate-300">
                            {position.counterparty}
                          </td>
                          <td className="px-4 py-4 text-slate-700 dark:text-slate-300">
                            {position.entity}
                          </td>
                          <td className="px-4 py-4 text-right">
                            {latestMTM ? (
                              <span
                                className={`font-mono tabular-nums font-medium ${
                                  latestMTM.mtm >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                                }`}
                              >
                                {fmtMTM(latestMTM.mtm)}
                              </span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-500 font-mono">—</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <div className="inline-flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleRunMTM(position)}
                                disabled={isRunning}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-400/30 bg-teal-50/50 dark:bg-teal-900/20 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-300 transition-all hover:bg-teal-100/50 dark:hover:bg-teal-900/30 disabled:opacity-50 disabled:cursor-not-allowed"
                                aria-label={`Run MTM for ${getCommodityLabel(position.commodity)} ${position.contract}`}
                              >
                                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                                {isRunning ? "Running…" : "Run MTM"}
                              </button>

                              <button
                                onClick={() => toggleExpand(position.id)}
                                disabled={!hasHistory}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-panel px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 transition-all hover:bg-slate-100/50 dark:hover:bg-slate-700/50 disabled:opacity-40 disabled:cursor-not-allowed"
                                aria-label={isExpanded ? "Collapse history" : "Expand history"}
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                                {hasHistory ? (isExpanded ? "Hide" : "History") : "No history"}
                              </button>

                              <button
                                onClick={() => handleRemove(position.id)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-700 bg-red-50/50 dark:bg-red-900/20 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-300 transition-all hover:bg-red-100/50 dark:hover:bg-red-900/30"
                                aria-label={`Remove position ${getCommodityLabel(position.commodity)} ${position.contract}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable History Row */}
                        {isExpanded && hasHistory && (
                          <tr className="bg-slate-50/30 dark:bg-slate-800/30">
                            <td colSpan={7} className="px-4 py-4">
                              <div className="ml-4 border-l-2 border-slate-200 dark:border-slate-700 pl-4">
                                <div className="flex items-center justify-between mb-3">
                                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                    MTM History ({getHistory(position.id).length} record(s))
                                  </h4>
                                  <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                                    Append-only · localStorage
                                  </span>
                                </div>

                                <div className="overflow-x-auto">
                                  <table className="w-full text-sm" role="table">
                                    <thead>
                                      <tr className="border-b border-line text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                        <th className="pb-2 pr-4">Date</th>
                                        <th className="pb-2 pr-4 text-right">MTM</th>
                                        <th className="pb-2 pr-4 text-right">Forward Price</th>
                                        <th className="pb-2 pr-4 text-right">FX Rate</th>
                                        <th className="pb-2 pr-4 text-right">Discount Factor</th>
                                        <th className="pb-2 text-right">Qty</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line/50">
                                      {getHistory(position.id)
                                        .slice()
                                        .reverse()
                                        .map((record, idx) => (
                                          <tr key={`${record.positionId}-${record.date}-${idx}`} className="hover:bg-slate-100/50 dark:hover:bg-slate-700/30">
                                            <td className="py-2 pr-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                              {fmtRecordDate(record.date)}
                                            </td>
                                            <td className="py-2 pr-4 text-right font-mono tabular-nums font-medium">
                                              <span
                                                className={
                                                  record.mtm >= 0
                                                    ? "text-emerald-600 dark:text-emerald-400"
                                                    : "text-red-600 dark:text-red-400"
                                                }
                                              >
                                                {fmtMTM(record.mtm)}
                                              </span>
                                            </td>
                                            <td className="py-2 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                              {formatNumber(record.forwardPrice)}
                                            </td>
                                            <td className="py-2 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                              {record.fxRate.toFixed(4)}
                                            </td>
                                            <td className="py-2 pr-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                              {record.discountFactor.toFixed(6)}
                                            </td>
                                            <td className="py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                                              {fmtQty(record.qty)}
                                            </td>
                                          </tr>
                                        ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Footer Info */}
        <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          <p>
            Data stored locally in your browser via localStorage. MTM = qty × forwardPrice × fxRate × discountFactor.
            Forward price derived from TecnoIndicator model curve at 12-month offset. Discount factor: e<sup>−0.05×1</sup> ≈ 0.9512.
          </p>
        </div>
      </div>
    </div>
  );
}