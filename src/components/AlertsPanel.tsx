"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Bell, CheckCheck, Mail, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";
import { alertCopy, describeAlert } from "../i18n/alerts";
import { ALERT_BANDS, ALERT_COMMODITIES, ALERT_REGIONS, ALERT_UNITS, MAX_ALERTS, type AlertInput, type AlertsSnapshot, type PriceAlert } from "../../lib/alerts/types";
import type { RegionId } from "../lib/model";

const FIELD = "mt-1.5 w-full rounded-xl border border-line bg-base px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:text-slate-100";
const BUTTON = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-600 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-300 dark:hover:text-teal-300";
const PRIMARY = `${BUTTON} border-teal-500/30 bg-teal-500/15 text-teal-800 dark:text-teal-200`;

export default function AlertsPanel({ initial, region, horizon }: { initial: AlertsSnapshot; region: RegionId; horizon: number }) {
  const { language } = useLanguage();
  const c = alertCopy[language];
  const id = useId();
  const year = new Date().getUTCFullYear();
  const [snapshot, setSnapshot] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [commodity, setCommodity] = useState<AlertInput["commodity"]>("oil");
  const [scope, setScope] = useState<AlertInput["region"]>(region);
  const [band, setBand] = useState<AlertInput["band"]>("avg");
  const [comparison, setComparison] = useState<AlertInput["comparison"]>("above");
  const [threshold, setThreshold] = useState("");
  const [start, setStart] = useState(year);
  const [end, setEnd] = useState(year + Math.max(0, Math.min(10, horizon)));
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const lifecycle = useRef(0);

  const errorText = error in c ? c[error as keyof typeof c] : c.alerts_unavailable;
  const date = (value: string | null) => value ? new Date(value).toLocaleString(language === "vi" ? "vi-VN" : language === "es" ? "es-ES" : "en-GB", { timeZone: "UTC" }) + " UTC" : c.never;

  const read = useCallback(async (signal?: AbortSignal) => {
    const response = await fetch("/api/alerts", { cache: "no-store", signal });
    if (!response.ok) throw new Error("alerts_unavailable");
    return response.json() as Promise<AlertsSnapshot>;
  }, []);

  // Refetch from cookies after focus changes (e.g. a magic link or sign-out in another tab).
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const onFocus = () => { const version = lifecycle.current; void read(controller.signal).then((value) => { if (active && version === lifecycle.current) setSnapshot(value); }).catch(() => {}); };
    window.addEventListener("focus", onFocus);
    if (new URLSearchParams(window.location.search).get("alert_auth") === "failed") setError("authFailed");
    return () => { active = false; controller.abort(); window.removeEventListener("focus", onFocus); };
  }, [read]);

  const scopes = useMemo(() => [...new Set(snapshot.alerts.filter((a) => a.enabled && a.year_end >= year).map((a) => a.region))].sort().join(","), [snapshot.alerts, year]);
  const account = snapshot.user?.id;
  const status = snapshot.status;

  // There was no forecast API polling before Alerts. Add it for signed-in users,
  // using the complete 10-year envelope regardless of dashboard horizon/filter.
  useEffect(() => {
    if (status !== "ready" || !account) return;
    const controller = new AbortController();
    let active = true;
    let inFlight = false;
    const poll = async () => {
      if (inFlight) return;
      inFlight = true;
      let failed = false;
      try {
        const regions = scopes ? scopes.split(",") : [];
        for (let i = 0; i < regions.length; i += 3) {
          await Promise.all(regions.slice(i, i + 3).map(async (r) => {
            const response = await fetch(`/api/forecast?region=${r}&horizon=10&lang=en`, { cache: "no-store", signal: controller.signal });
            if (!response.ok || response.headers.get("X-Alert-Evaluation") === "unavailable") failed = true;
          }));
        }
        const next = await read(controller.signal);
        if (active) { setSnapshot(next); if (failed) setError("alerts_unavailable"); else setError((previous) => previous === "alerts_unavailable" ? "" : previous); }
      } catch { if (active) setError("alerts_unavailable"); }
      finally { inFlight = false; }
    };
    void poll();
    const timer = setInterval(() => void poll(), 120_000);
    return () => { active = false; controller.abort(); clearInterval(timer); };
  }, [account, status, scopes, read]);

  // Ignore a completed mutation/check from an older account/session.
  useEffect(() => {
    lifecycle.current++;
    setEditing(null); setThreshold(""); setEmailEnabled(false); setToken(""); setCodeSent(false); setBusy(false);
  }, [account]);

  const mutate = async (path: string, method: string, body?: unknown) => {
    const version = lifecycle.current;
    setBusy(true); setError("");
    try {
      const response = await fetch(path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "alerts_unavailable");
      if (version === lifecycle.current) setSnapshot(result as AlertsSnapshot);
      return true;
    } catch (err) {
      if (version === lifecycle.current) setError(err instanceof Error ? err.message : "alerts_unavailable");
      return false;
    } finally { setBusy(false); }
  };

  const auth = async (action: "send-code" | "verify-code" | "sign-out") => {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/alerts/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, token }) });
      if (!response.ok) throw new Error("authFailed");
      if (action === "send-code") setCodeSent(true);
      else {
        lifecycle.current++;
        setSnapshot({ ...initial, status: "signed-out", user: null, alerts: [], events: [] });
        setSnapshot(await read());
        setToken(""); setEditing(null); setCodeSent(false);
      }
    } catch { setError("authFailed"); }
    finally { setBusy(false); }
  };

  const edit = (rule: PriceAlert) => {
    setEditing(rule.id); setCommodity(rule.commodity); setScope(rule.region); setBand(rule.band);
    setComparison(rule.comparison); setThreshold(String(rule.threshold)); setStart(Math.max(year, rule.year_start));
    setEnd(Math.max(year, rule.year_end)); setEmailEnabled(rule.email_enabled); setEnabled(rule.enabled);
    document.getElementById(`${id}-form`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const input: AlertInput = { commodity, region: scope, band, comparison, threshold: Number(threshold), year_start: start, year_end: end, email_enabled: emailEnabled, enabled, language };
    if (await mutate(editing ? `/api/alerts/${editing}` : "/api/alerts", editing ? "PATCH" : "POST", input)) {
      setEditing(null); setThreshold(""); setEmailEnabled(false); setEnabled(true);
    }
  };
  const removeRule = async (rule: PriceAlert) => {
    if (!window.confirm(c.confirmDelete)) return;
    if (await mutate(`/api/alerts/${rule.id}`, "DELETE") && editing === rule.id) {
      setEditing(null); setThreshold(""); setEmailEnabled(false); setEnabled(true);
    }
  };
  const check = async () => {
    const version = lifecycle.current;
    setChecking(true); setError("");
    try {
      for (const r of scopes ? scopes.split(",") : []) {
        const response = await fetch(`/api/forecast?region=${r}&horizon=10&lang=en`, { cache: "no-store" });
        if (!response.ok || response.headers.get("X-Alert-Evaluation") === "unavailable") throw new Error();
      }
      const value = await read();
      if (version === lifecycle.current) setSnapshot(value);
    } catch { setError("alerts_unavailable"); }
    finally { setChecking(false); }
  };

  return (
    <section id="alerts" className="relative scroll-mt-20 border-t border-line py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-3xl">
            <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-teal-600 dark:text-teal-300"><Bell className="h-4 w-4" />{c.eyebrow}</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">{c.title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">{c.description}</p>
          </div>
          {snapshot.user && <div className="flex flex-wrap gap-2">
            <button className={BUTTON} disabled={busy || checking} onClick={() => void check()}><RefreshCw className={`h-3.5 w-3.5 ${checking ? "animate-spin" : ""}`} />{checking ? c.refreshing : c.refresh}</button>
            <button className={BUTTON} disabled={busy} onClick={() => void auth("sign-out")}>{c.signOut}</button>
          </div>}
        </div>
        {error && <p role="alert" className="mb-5 rounded-xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">{errorText}</p>}
        {snapshot.status === "unavailable" && <p className="rounded-2xl border border-line bg-panel/60 p-6 text-sm text-slate-600 dark:text-slate-400">{c.unavailable}</p>}
        {snapshot.status === "error" && <div className="rounded-2xl border border-line p-6"><p className="text-sm text-slate-600 dark:text-slate-400">{c.error}</p><button className={`${BUTTON} mt-4`} disabled={checking} onClick={() => void check()}>{c.refresh}</button></div>}
        {snapshot.status === "signed-out" && (
          <form onSubmit={(e) => { e.preventDefault(); void auth(codeSent ? "verify-code" : "send-code"); }} className="max-w-xl rounded-2xl border border-line bg-panel/60 p-6">
            <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white"><ShieldCheck className="h-5 w-5 text-teal-500" />{c.signIn}</h3>
            <fieldset disabled={busy}>
              <label className="mt-5 block text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor={`${id}-email`}>{c.email}</label>
              <input id={`${id}-email`} type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => { setEmail(e.target.value); setCodeSent(false); }} className={FIELD} />
              {codeSent && <><p role="status" className="mt-3 text-xs text-teal-700 dark:text-teal-300">{c.codeSent}</p><label htmlFor={`${id}-code`} className="mt-4 block text-xs font-semibold text-slate-700 dark:text-slate-300">{c.code}</label><input id={`${id}-code`} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,8}" required value={token} onChange={(e) => setToken(e.target.value)} className={FIELD} /></>}
              <div className="mt-4 flex flex-wrap gap-2"><button className={PRIMARY} type="submit"><Mail className="h-4 w-4" />{busy ? c.busy : codeSent ? c.verify : c.sendCode}</button>{codeSent && <button type="button" className={BUTTON} onClick={() => void auth("send-code")}>{c.sendCode}</button>}</div>
            </fieldset>
          </form>
        )}
        {snapshot.status === "ready" && snapshot.user && <>
          <p className="mb-5 text-xs text-slate-600 dark:text-slate-400">{c.signedIn} <span className="font-semibold">{snapshot.user.email}</span></p>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <form id={`${id}-form`} onSubmit={(e) => void save(e)} className="rounded-2xl border border-line bg-panel/60 p-5 sm:p-6">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white"><Plus className="h-4 w-4 text-teal-500" />{editing ? c.editRule : c.newRule}</h3>
              <fieldset disabled={busy || (!editing && snapshot.alerts.length >= MAX_ALERTS)} className="mt-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.commodity}<select aria-label={c.commodity} className={FIELD} value={commodity} onChange={(e) => setCommodity(e.target.value as AlertInput["commodity"])}>{ALERT_COMMODITIES.map((key) => <option key={key} value={key}>{c[key]}</option>)}</select></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.region}<select aria-label={c.region} className={FIELD} value={scope} onChange={(e) => setScope(e.target.value as AlertInput["region"])}>{ALERT_REGIONS.map((key) => <option key={key} value={key}>{c[key]}</option>)}</select></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.band}<select aria-label={c.band} className={FIELD} value={band} onChange={(e) => setBand(e.target.value as AlertInput["band"])}>{ALERT_BANDS.map((key) => <option key={key} value={key}>{c[key]}</option>)}</select></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.comparison}<select aria-label={c.comparison} className={FIELD} value={comparison} onChange={(e) => setComparison(e.target.value as AlertInput["comparison"])}><option value="above">{c.above}</option><option value="below">{c.below}</option></select></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 sm:col-span-2">{c.threshold} ({ALERT_UNITS[commodity]})<input type="number" required min="0.000001" max="1000000000" step="any" value={threshold} onChange={(e) => setThreshold(e.target.value)} className={FIELD} /></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.yearStart}<input type="number" min={year} max={year + 10} required value={start} onChange={(e) => setStart(Number(e.target.value))} className={FIELD} /></label>
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">{c.yearEnd}<input type="number" min={Math.max(year, start)} max={year + 10} required value={end} onChange={(e) => setEnd(Number(e.target.value))} className={FIELD} /></label>
                </div>
                <label className="mt-5 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="accent-teal-600" />{c.enabled}</label>
                <label className="mt-3 flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300"><input type="checkbox" checked={emailEnabled} disabled={!snapshot.emailAvailable && !emailEnabled} onChange={(e) => setEmailEnabled(e.target.checked)} className="accent-teal-600" /><Mail className="h-3.5 w-3.5" />{c.emailEnabled}</label>
                {!snapshot.emailAvailable && <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">{c.emailUnavailable}</p>}
                <div className="mt-5 flex gap-2"><button className={PRIMARY} type="submit">{busy ? c.busy : c.save}</button>{editing && <button type="button" className={BUTTON} onClick={() => { setEditing(null); setThreshold(""); setEmailEnabled(false); setEnabled(true); }}>{c.cancel}</button>}</div>
              </fieldset>
              {!editing && snapshot.alerts.length >= MAX_ALERTS && <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{c.alert_limit}</p>}
              <p className="mt-4 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">{c.policy}</p>
            </form>
            <div className="min-w-0 space-y-6">
              <div className="rounded-2xl border border-line bg-panel/40 p-5 sm:p-6">
                <h3 className="flex items-center justify-between font-display text-lg font-semibold text-slate-900 dark:text-white">{c.rules}<span className="font-sans text-xs text-slate-500">{snapshot.alerts.length}/{MAX_ALERTS}</span></h3>
                {snapshot.alerts.length === 0 ? <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{c.noRules}</p> : <ul className="mt-4 max-h-[560px] space-y-3 overflow-y-auto">
                  {snapshot.alerts.map((rule) => <li key={rule.id} className="rounded-xl border border-line bg-base/40 p-4">
                    <p className="break-words text-sm font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{describeAlert(rule, language)}</p>
                    <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400"><span className={rule.enabled ? "text-teal-700 dark:text-teal-300" : ""}>{!rule.enabled ? c.paused : rule.year_end < year ? c.ruleExpired : rule.condition_met ? c.met : c.active}</span> · {c.lastChecked}: <time suppressHydrationWarning>{date(rule.last_checked_at)}</time></p>
                    <div className="mt-3 flex flex-wrap gap-2"><button className={BUTTON} disabled={busy} onClick={() => edit(rule)}>{c.edit}</button><button className={BUTTON} disabled={busy} onClick={() => void mutate(`/api/alerts/${rule.id}`, "PATCH", { enabled: !rule.enabled })}>{rule.enabled ? c.pause : c.resume}</button><button className={`${BUTTON} hover:text-rose-600`} disabled={busy} onClick={() => void removeRule(rule)}>{c.remove}</button></div>
                  </li>)}
                </ul>}
              </div>
              <div className="rounded-2xl border border-line bg-panel/40 p-5 sm:p-6">
                <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-slate-900 dark:text-white"><Bell className="h-4 w-4 text-teal-500" />{c.history}<span aria-label={c.unread} className="ml-auto rounded-full bg-teal-500/15 px-2 py-0.5 font-sans text-xs text-teal-700 dark:text-teal-300">{snapshot.events.filter((e) => !e.read_at).length}</span></h3>
                <div aria-live="polite" aria-relevant="additions" className="mt-4 max-h-[560px] space-y-3 overflow-y-auto">
                  {snapshot.events.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">{c.noEvents}</p>}
                  {snapshot.events.map((event) => <article key={event.id} className={`rounded-xl border p-4 ${event.read_at ? "border-line bg-base/30" : "border-teal-500/30 bg-teal-500/5"}`}>
                    <p className="text-xs font-semibold leading-relaxed text-slate-800 dark:text-slate-100">{describeAlert(event.payload, language)}</p>
                    <p className="mt-2 text-sm text-teal-700 dark:text-teal-300">{c.matched}: {event.payload.value} {ALERT_UNITS[event.payload.commodity]} · {event.payload.year}</p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">{c[event.payload.served_from]} · {c[event.email_status]}</p>
                    <time className="mt-1 block text-[11px] text-slate-500 dark:text-slate-400" suppressHydrationWarning>{date(event.created_at)}</time>
                    {!event.read_at && <button className={`${BUTTON} mt-3`} disabled={busy} onClick={() => void mutate(`/api/alerts/events/${event.id}`, "PATCH")}><CheckCheck className="h-3.5 w-3.5" />{c.read}</button>}
                  </article>)}
                </div>
              </div>
            </div>
          </div>
          <p className="mt-5 text-[11px] text-slate-500 dark:text-slate-400">{c.poll}</p>
        </>}
      </div>
    </section>
  );
}
