"use client";

import { useCallback, useRef, useState } from "react";
import {
  backtestToCsv,
  runBacktest,
  validateBacktestRequest,
} from "../lib/backtest/engine";
import { generateHistoricalSeries } from "../lib/backtest/history";
import {
  BacktestValidationError,
  type BacktestRequest,
  type BacktestResult,
} from "../lib/backtest/types";

export type BacktestDataSource = "supabase" | "historical_model" | "local_model";

export interface UseBacktestReturn {
  loading: boolean;
  error: string | null;
  result: BacktestResult | null;
  dataSource: BacktestDataSource | null;
  run: (request: BacktestRequest) => Promise<BacktestResult | null>;
  reset: () => void;
}

function normalizeDataSource(raw: unknown): BacktestDataSource {
  return raw === "supabase" ? "supabase" : "historical_model";
}

function errorMessage(e: unknown): string {
  if (e instanceof BacktestValidationError) return e.message;
  if (e instanceof Error) return e.message;
  return "Backtest failed";
}

/**
 * Runs a backtest against `/api/backtest`. If the request fails (offline,
 * missing route, 5xx, etc.) it falls back to the pure client-side engine over
 * the deterministic 10-year model series so the feature still works.
 */
export function useBacktest(): UseBacktestReturn {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BacktestResult | null>(null);
  const [dataSource, setDataSource] = useState<BacktestDataSource | null>(null);
  const seqRef = useRef(0);

  const reset = useCallback(() => {
    seqRef.current += 1;
    setLoading(false);
    setError(null);
    setResult(null);
    setDataSource(null);
  }, []);

  const run = useCallback(async (request: BacktestRequest): Promise<BacktestResult | null> => {
    const seq = ++seqRef.current;
    setLoading(true);
    setError(null);

    try {
      try {
        const res = await fetch("/api/backtest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        });
        const data = (await res.json().catch(() => null)) as
          | { ok?: boolean; result?: BacktestResult; dataSource?: unknown }
          | null;
        if (seq !== seqRef.current) return null;
        if (res.ok && data?.ok === true && data.result) {
          const next = data.result;
          setResult(next);
          setDataSource(normalizeDataSource(data.dataSource));
          setLoading(false);
          return next;
        }
      } catch {
        // Network / non-JSON failure — fall through to the local engine.
      }

      if (seq !== seqRef.current) return null;
      try {
        const validated = validateBacktestRequest(request);
        const series = generateHistoricalSeries(validated.commodity, validated.region);
        const localResult = runBacktest(validated, series);
        if (seq !== seqRef.current) return null;
        setResult(localResult);
        setDataSource("local_model");
        setLoading(false);
        return localResult;
      } catch (localError) {
        if (seq !== seqRef.current) return null;
        setResult(null);
        setDataSource(null);
        setError(errorMessage(localError));
        setLoading(false);
        return null;
      }
    } catch (e) {
      if (seq !== seqRef.current) return null;
      setResult(null);
      setDataSource(null);
      setError(errorMessage(e));
      setLoading(false);
      return null;
    }
  }, []);

  return { loading, error, result, dataSource, run, reset };
}

/** Downloads a backtest result as a CSV file. Safe to call during SSR (no-op). */
export function downloadBacktestCsv(result: BacktestResult): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const csv = backtestToCsv(result);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const { commodity, region, strategy } = result.request;
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `tecnoindicator-backtest-${commodity}-${region}-${strategy}.csv`;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
