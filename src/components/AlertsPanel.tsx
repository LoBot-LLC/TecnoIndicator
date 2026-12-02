"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, BellRing, Mail, Plus, Trash2, X } from "lucide-react";
import Reveal from "./Reveal";
import { COMMODITIES, START_YEAR, EVAL_REGIONS } from "../lib/model";
import { useLanguage } from "../i18n/LanguageContext";
import {
  useAlerts,
  type AlertChannel,
  AlertEvent,
  type AlertCommodity,
  type AlertDirection,
  type AlertInput,
  type AlertRegion,
  PriceAlert,
} from "../hook/useAlerts";

const UNIT_HINT: Record<AlertCommodity, string> = {
  oil: "USD/barrel",
  electricity: "USD/MWh",
  water: "USD/m³",
};

const MIN_YEAR = START_YEAR;
const MAX_YEAR = START_YEAR + 10;

function formatEventTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const inputClass =
  "w-full rounded-lg border border-line bg-base/60 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none transition-colors focus:border-teal-400 dark:focus:border-teal-300";

const labelClass =
  "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-500";

export default function AlertsPanel() {
  const { t } = useLanguage();
  const {
    alerts,
    events,
    newEvents,
    loading,
    saving,
    error,
    configured,
    createAlert,
    removeAlert,
    evaluate,
    dismissNewEvents,
  } = useAlerts();

  // --- form state ---
  const [commodity, setCommodity] = useState<AlertCommodity>("oil");
  const [region, setRegion] = useState<AlertRegion>("global");
  const [direction, setDirection] = useState<AlertDirection>("above");
  const [threshold, setThreshold] = useState("");
  const [yearFrom, setYearFrom] = useState(MIN_YEAR);
  const [yearTo, setYearTo] = useState(Math.min(MIN_YEAR + 5, MAX_YEAR));
  const [channel, setChannel] = useState<AlertChannel>("in_app");
  const [email, setEmail] = useState("");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setYearFrom((y) => Math.min(Math.max(y, MIN_YEAR), MAX_YEAR));
    setYearTo((y) => Math.min(Math.max(y, MIN_YEAR), MAX_YEAR));
  }, []);

  const validate = (): AlertInput | null => {
    const errs: Record<string, string> = {};
    const value = Number(threshold);
    if (!threshold.trim() || Number.isNaN(value) || value <= 0) {
      errs.threshold = t("alerts.error.threshold");
    }
    if (yearFrom > yearTo) {
      errs.yearFrom = t("alerts.error.yearRange");
    }
    if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = t("alerts.error.email");
    }
    setFormErrors(errs);
    if (Object.keys(errs).length > 0) return null;
    return {
      commodity,
      region,
      direction,
      threshold: value,
      year_from: yearFrom,
      year_to: yearTo,
      channel,
      email: channel === "email" ? email.trim() : null,
    };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const input = validate();
    if (!input) return;
    const ok = await createAlert(input);
    if (ok) {
      setThreshold("");
      setFormErrors({});
      // Run an evaluation right away so a new alert triggers immediately if
      // the current price already crosses the threshold.
      void evaluate();
    }
  };

  const handleDelete = async (id: string) => {
    void removeAlert(id);
  };

  const unit = UNIT_HINT[commodity];

  const yearOptions = useMemo(
    () => Array.from({ length: MAX_YEAR - MIN_YEAR + 1 }, (_, i) => MIN_YEAR + i),
    [],
  );

  return (
    <section id="alerts" className="relative scroll-mt-20 border-t border-line py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="mb-10 max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-teal-400 dark:text-teal-300/80">
              {t("alerts.eyebrow")}
            </p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {t("alerts.title")}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-500">
              {t("alerts.desc")}
            </p>
          </div>
        </Reveal>

        {!configured ? (
          <Reveal>
            <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-6 text-sm text-amber-700 dark:text-amber-300">
              <p className="flex items-center gap-2 font-semibold">
                <Bell className="h-4 w-4" /> {t("alerts.notConfiguredTitle")}
              </p>
              <p className="mt-2 leading-relaxed">{t("alerts.notConfiguredBody")}</p>
            </div>
          </Reveal>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Create-alert form */}
            <Reveal>
              <form
                onSubmit={handleSubmit}
                className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6"
                noValidate
              >
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Plus className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                  {t("alerts.form.title")}
                </h3>

                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="alert-commodity" className={labelClass}>
                      {t("alerts.form.commodity")}
                    </label>
                    <select
                      id="alert-commodity"
                      value={commodity}
                      onChange={(e) => setCommodity(e.target.value as AlertCommodity)}
                      className={inputClass}
                    >
                      {COMMODITIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {t("alerts.form.unitHint", { unit })}
                    </p>
                  </div>

                  <div>
                    <label htmlFor="alert-region" className={labelClass}>
                      {t("alerts.form.region")}
                    </label>
                    <select
                      id="alert-region"
                      value={region}
                      onChange={(e) => setRegion(e.target.value as AlertRegion)}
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
                    <label htmlFor="alert-direction" className={labelClass}>
                      {t("alerts.form.direction")}
                    </label>
                    <select
                      id="alert-direction"
                      value={direction}
                      onChange={(e) => setDirection(e.target.value as AlertDirection)}
                      className={inputClass}
                    >
                      <option value="above">{t("alerts.direction.above")}</option>
                      <option value="below">{t("alerts.direction.below")}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="alert-threshold" className={labelClass}>
                      {t("alerts.form.threshold")}
                    </label>
                    <input
                      id="alert-threshold"
                      type="number"
                      min="0"
                      step="any"
                      value={threshold}
                      onChange={(e) => setThreshold(e.target.value)}
                      placeholder={unit === "USD/barrel" ? "120" : unit === "USD/MWh" ? "200" : "3.5"}
                      className={inputClass}
                      aria-invalid={!!formErrors.threshold}
                    />
                    {formErrors.threshold && (
                      <p className="mt-1 text-[10px] font-medium text-rose-500 dark:text-rose-400">
                        {formErrors.threshold}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="alert-year-from" className={labelClass}>
                      {t("alerts.form.yearFrom")}
                    </label>
                    <select
                      id="alert-year-from"
                      value={yearFrom}
                      onChange={(e) => setYearFrom(Number(e.target.value))}
                      className={inputClass}
                      aria-invalid={!!formErrors.yearFrom}
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    {formErrors.yearFrom && (
                      <p className="mt-1 text-[10px] font-medium text-rose-500 dark:text-rose-400">
                        {formErrors.yearFrom}
                      </p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="alert-year-to" className={labelClass}>
                      {t("alerts.form.yearTo")}
                    </label>
                    <select
                      id="alert-year-to"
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

                  <div>
                    <label htmlFor="alert-channel" className={labelClass}>
                      {t("alerts.form.channel")}
                    </label>
                    <select
                      id="alert-channel"
                      value={channel}
                      onChange={(e) => setChannel(e.target.value as AlertChannel)}
                      className={inputClass}
                    >
                      <option value="in_app">{t("alerts.channel.inApp")}</option>
                      <option value="email">{t("alerts.channel.email")}</option>
                    </select>
                  </div>

                  {channel === "email" && (
                    <div>
                      <label htmlFor="alert-email" className={labelClass}>
                        {t("alerts.form.email")}
                      </label>
                      <input
                        id="alert-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className={inputClass}
                        aria-invalid={!!formErrors.email}
                      />
                      {formErrors.email && (
                        <p className="mt-1 text-[10px] font-medium text-rose-500 dark:text-rose-400">
                          {formErrors.email}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="mt-5 inline-flex items-center gap-2 rounded-full bg-teal-500 px-5 py-2 text-sm font-semibold text-slate-900 transition-colors hover:bg-teal-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="h-4 w-4" />
                  {saving ? t("alerts.form.creating") : t("alerts.form.submit")}
                </button>

                {error && (
                  <p className="mt-3 text-xs font-medium text-rose-500 dark:text-rose-400">{error}</p>
                )}
              </form>
            </Reveal>

            {/* Alerts list */}
            <Reveal delay={60}>
              <div className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
                <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                  <Bell className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                  {t("alerts.list.title")}
                </h3>
                {loading ? (
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{t("alerts.loading")}</p>
                ) : alerts.length === 0 ? (
                  <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{t("alerts.list.empty")}</p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {alerts.map((a) => (
                      <AlertRow key={a.id} alert={a} onDelete={handleDelete} />
                    ))}
                  </ul>
                )}
              </div>
            </Reveal>
          </div>
        )}

        {/* Triggered events */}
        {configured && events.length > 0 && (
          <Reveal delay={120}>
            <div className="mt-6 rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
              <h3 className="flex items-center gap-2 font-display text-base font-semibold text-slate-900 dark:text-white">
                <BellRing className="h-4 w-4 text-teal-400 dark:text-teal-300" />
                {t("alerts.events.title")}
              </h3>
              <ul className="mt-4 space-y-2">
                {events.slice(0, 10).map((ev) => (
                  <li
                    key={ev.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 rounded-lg border border-line bg-base/50 px-3 py-2"
                  >
                    <span className="text-xs text-slate-700 dark:text-slate-300">{ev.message}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatEventTime(ev.triggered_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        )}
      </div>

      {/* Toast banner for newly triggered events */}
      {newEvents.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-auto fixed inset-x-4 top-20 z-50 mx-auto max-w-xl rounded-2xl border border-teal-400/40 bg-panel p-4 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <BellRing className="h-4 w-4 shrink-0 text-teal-400 dark:text-teal-300" />
              {t("alerts.toast.title")}
            </p>
            <button
              type="button"
              onClick={dismissNewEvents}
              aria-label={t("alerts.toast.dismiss")}
              className="rounded p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {newEvents.map((ev) => (
              <li key={ev.id} className="text-xs text-slate-600 dark:text-slate-400">
                {ev.message}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function AlertRow({ alert, onDelete }: { alert: PriceAlert; onDelete: (id: string) => void }) {
  const { t } = useLanguage();
  const commodity = COMMODITIES.find((c) => c.id === alert.commodity);
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-base/50 px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-900 dark:text-white">
          {commodity?.short ?? alert.commodity} · {alert.region} ·{" "}
          {alert.direction === "above" ? t("alerts.direction.above") : t("alerts.direction.below")}{" "}
          {alert.threshold} {commodity?.unit ?? ""}
        </p>
        <p className="mt-0.5 flex items-center gap-2 text-[10px] text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            {alert.year_from}–{alert.year_to}
          </span>
          <span className="inline-flex items-center gap-1">
            {alert.channel === "email" ? (
              <>
                <Mail className="h-3 w-3" /> {alert.email}
              </>
            ) : (
              t("alerts.channel.inApp")
            )}
          </span>
          <span
            className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
              alert.active
                ? "bg-teal-500/15 text-teal-500 dark:text-teal-300"
                : "bg-line text-slate-500 dark:text-slate-400"
            }`}
          >
            {alert.active ? t("alerts.state.active") : t("alerts.state.inactive")}
          </span>
        </p>
      </div>
      <button
        type="button"
        onClick={() => onDelete(alert.id)}
        aria-label={t("alerts.list.delete")}
        className="rounded-lg p-2 text-slate-500 transition-colors hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </li>
  );
}

export type { AlertEvent, AlertRegion };
