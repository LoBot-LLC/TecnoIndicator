import type { CommodityId, RegionId } from "../model";

export type { CommodityId, RegionId };

export interface HistoryPoint {
  /** First day of the month, `YYYY-MM-DD`. */
  period: string;
  price: number;
  source?: string;
}

export type BacktestStrategy = "alert" | "forecast";
export type BacktestDirection = "above" | "below";

export interface BacktestRequest {
  commodity: CommodityId;
  region: RegionId;
  strategy: BacktestStrategy;
  direction?: BacktestDirection;
  threshold?: number;
  yearFrom?: number;
  yearTo?: number;
  horizonMonths?: number;
  lookbackMonths?: number;
}

export interface BacktestMetrics {
  observations: number;
  hitRate: number | null;
  falseAlarmRate: number | null;
  mae: number | null;
  mape: number | null;
  rmse: number | null;
  bias: number | null;
  directionalAccuracy: number | null;
  strategyReturnPct: number | null;
  buyHoldReturnPct: number;
  maxDrawdownPct: number;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  annualizedVolatilityPct: number;
}

export interface BacktestTimelinePoint {
  period: string;
  actual: number;
  forecast: number | null;
  signal: "long" | "short" | "flat" | null;
  alertFired: boolean;
  equity: number | null;
}

export interface BacktestAnnualPoint {
  year: number;
  avgActual: number;
  avgForecast: number | null;
  alertFires: number;
  hitRate: number | null;
}

export interface BacktestResult {
  request: BacktestRequest;
  strategy: BacktestStrategy;
  metrics: BacktestMetrics;
  timeline: BacktestTimelinePoint[];
  annual: BacktestAnnualPoint[];
  summary: string;
}

export class BacktestValidationError extends Error {
  field: string;

  constructor(field: string, message: string) {
    super(message);
    this.name = "BacktestValidationError";
    this.field = field;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
