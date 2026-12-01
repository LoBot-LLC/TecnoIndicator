import { useLanguage } from "../i18n/LanguageContext";
import { BellRing, ChevronRight } from "lucide-react";

export interface PriceAlert {
  commodity: string;
  region: string;
  year: string;
  /** Price above which the alert fires. */
  exceeds?: number;
  /** Price below which the alert fires. */
  dropsBelow?: number;
  status: "active" | "dismissed" | "triggered";
}

export interface AlertsPanelProps {
  alerts: PriceAlert[];
  onDismiss?: (commodity: string, region: string) => void;
}

export default function AlertsPanel({ alerts, onDismiss }: AlertsPanelProps) {
  const { t } = useLanguage();

  if (alerts.length === 0) {
    return (
      <div className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {t("alert.title")}
          </h3>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
            <BellRing className="h-3 w-3" />
            {alerts.length} {t("alert.title").toLowerCase()}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
          {t("alert.title")}
        </h3>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/30 bg-teal-400/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-teal-300">
          <BellRing className="h-3 w-3" />
          {alerts.length} {t("alert.title").toLowerCase()}
        </span>
      </div>

      <div className="mt-4 divide-y divide-line/60">
        {alerts.map((alert, index) => {
          const statusLabel =
            alert.status === "triggered"
              ? t("alert.triggered")
              : alert.status === "dismissed"
                ? t("alert.dismissed")
                : alert.status;
          const dismissible = alert.status !== "dismissed";
          return (
            <div key={`${alert.commodity}-${alert.region}-${index}`} className="py-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                      {t("alert.commodity")}: {alert.commodity}
                    </p>
                    <span className="rounded-full border border-line bg-base/40 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {alert.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {t("alert.region")}: {alert.region} · {t("alert.year")}: {alert.year}
                  </p>
                  {(alert.exceeds != null || alert.dropsBelow != null) && (
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                      {alert.exceeds != null && (
                        <span className="mr-2">
                          {t("alert.exceeds")}: {alert.exceeds}
                        </span>
                      )}
                      {alert.dropsBelow != null && (
                        <span>
                          {t("alert.dropsBelow")}: {alert.dropsBelow}
                        </span>
                      )}
                    </p>
                  )}
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    Status: {statusLabel}
                  </p>
                </div>

                {dismissible && (
                  <button
                    type="button"
                    onClick={() => onDismiss?.(alert.commodity, alert.region)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-400/15"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                    {t("alert.dismiss")}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}