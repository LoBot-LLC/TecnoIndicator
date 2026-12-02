import { useState, type FormEvent } from "react";
import { useLanguage } from "../i18n/LanguageContext";
import type { PriceAlert } from "./AlertsPanel";

export default function AlertRuleForm({ onSaved }: { onSaved?: (alert: PriceAlert) => void }) {
  const { t } = useLanguage();
  const [commodity, setCommodity] = useState("");
  const [region, setRegion] = useState("");
  const [year, setYear] = useState("");
  const [exceeds, setExceeds] = useState("");
  const [dropsBelow, setDropsBelow] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const alert: PriceAlert = {
      commodity,
      region,
      year: year || String(new Date().getFullYear() + 5),
      exceeds: exceeds ? Number(exceeds) : undefined,
      dropsBelow: dropsBelow ? Number(dropsBelow) : undefined,
      status: "active",
    };

    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commodity,
          region,
          horizonYear: year ? Number(year) : undefined,
          lowerThreshold: dropsBelow ? Number(dropsBelow) : undefined,
          upperThreshold: exceeds ? Number(exceeds) : undefined,
          direction: exceeds ? "above" : "below",
        }),
      });
      if (!res.ok) {
        setFeedback({ ok: false, message: t("alert.error") });
        return;
      }
      setFeedback({ ok: true, message: t("alert.saved") });
      if (onSaved) onSaved(alert);
    } catch {
      setFeedback({ ok: false, message: t("alert.error") });
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setCommodity("");
    setRegion("");
    setYear("");
    setExceeds("");
    setDropsBelow("");
    setFeedback(null);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6"
    >
      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
        {t("alert.formTitle")}
      </h3>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
            {t("alert.commodity")}
          </span>
          <select
            value={commodity}
            onChange={(e) => setCommodity(e.target.value)}
            required
            className="mt-1.5 w-full rounded-xl border border-line bg-base/40 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="" disabled>
              {t("alert.commodity")}
            </option>
            <option value="oil">Oil</option>
            <option value="electricity">Electricity</option>
            <option value="water">Water</option>
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
            {t("alert.region")}
          </span>
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            required
            className="mt-1.5 w-full rounded-xl border border-line bg-base/40 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="" disabled>
              {t("alert.region")}
            </option>
            <option value="global">Global</option>
            <option value="americas">Americas</option>
            <option value="europe">Europe</option>
            <option value="asia">Asia</option>
            <option value="africa">Africa</option>
            <option value="oceania">Oceania</option>
          </select>
        </label>
      </div>

      <div className="mt-4">
        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
            {t("alert.year")}
          </span>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(e.target.value)}
            min="1"
            max="10"
            required
            className="mt-1.5 w-full rounded-xl border border-line bg-base/40 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
          />
        </label>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
            {t("alert.exceeds")}
          </span>
          <input
            type="number"
            value={exceeds}
            onChange={(e) => setExceeds(e.target.value)}
            min="0"
            step="any"
            placeholder="100"
            required
            className="mt-1.5 w-full rounded-xl border border-line bg-base/40 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
          />
        </label>

        <label className="block">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-400">
            {t("alert.dropsBelow")}
          </span>
          <input
            type="number"
            value={dropsBelow}
            onChange={(e) => setDropsBelow(e.target.value)}
            min="0"
            step="any"
            placeholder="50"
            required
            className="mt-1.5 w-full rounded-xl border border-line bg-base/40 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-100"
          />
        </label>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-teal-400/15 px-4 py-2 text-sm font-semibold text-teal-200 transition-colors hover:bg-teal-400/25 disabled:opacity-60"
        >
          {saving && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-teal-200/30 border-t-teal-200" />
          )}
          {t("alert.save")}
        </button>
        <button
          type="button"
          onClick={handleCancel}
          className="rounded-xl border border-line bg-panel/5 px-4 py-2 text-sm font-semibold text-slate-700 dark:text-slate-300 transition-colors hover:border-line-strong"
        >
          {t("alert.cancel")}
        </button>
      </div>

      {feedback && (
        <p
          role="status"
          className={`mt-4 text-sm font-medium ${
            feedback.ok
              ? "text-emerald-400 dark:text-emerald-300"
              : "text-rose-400 dark:text-rose-300"
          }`}
        >
          {feedback.message}
        </p>
      )}
    </form>
  );
}