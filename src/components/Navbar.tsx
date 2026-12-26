import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileCode2, FileImage, FileText, Menu, X } from "lucide-react";
import Logo from "./Logo";
import { GithubIcon } from "./icons";
import { EVENTS, emit } from "../lib/events";
import SettingsMenu from "./SettingsMenu";
import { useLanguage } from "../i18n/LanguageContext";
import type { TranslationKey } from "../i18n/dictionaries";

const LINKS: ReadonlyArray<{ href: string; labelKey: TranslationKey }> = [
  { href: "#forecast", labelKey: "nav.forecast" },
  { href: "#regions", labelKey: "nav.regions" },
  { href: "#factors", labelKey: "nav.factors" },
  { href: "#about", labelKey: "nav.about" },
];

const REPO_URL = "https://github.com/LoBot-LLC/TecnoIndicator";

export default function Navbar() {
  const { t } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  const exportButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (exportOpen) {
          setExportOpen(false);
          // Disclosure pattern: Escape closes and returns focus to the toggle.
          exportButtonRef.current?.focus();
        }
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  // Scrolling away is a deliberate "done with this" signal: don't let the
  // anchored menu ride along in the sticky header covering content.
  useEffect(() => {
    if (!exportOpen) return;
    const onScroll = () => setExportOpen(false);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [exportOpen]);

  const doExport = (kind: "png" | "csv" | "md") => {
    emit(
      kind === "png"
        ? EVENTS.EXPORT_PNG
        : kind === "csv"
          ? EVENTS.EXPORT_CSV
          : EVENTS.EXPORT_MD,
    );
    setExportOpen(false);
    setMobileOpen(false);
  };

  return (
    <header
      id="top"
      ref={headerRef}
      className={`sticky top-0 z-50 border-b transition-all duration-300 ease-out-expo ${
        scrolled
          ? "border-line bg-[var(--surface)] backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          : "border-transparent bg-base/30 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo
          onClick={() => {
            setMobileOpen(false);
            setExportOpen(false);
          }}
        />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label={t("nav.primary")}>
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              onClick={() => setExportOpen(false)}
              className="rounded-full px-3.5 py-2 font-mono text-[13px] font-medium text-slate-600 transition-colors hover:bg-brand-400/10 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-panel/10 dark:hover:text-teal-200"
            >
              {t(l.labelKey)}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {/* Settings (currency, theme, fonts, units) */}
          <SettingsMenu />

          {/* Export dropdown — anchored directly to the Export button
              (absolute, top-full of this relative wrapper). Deliberately
              small footprint (w-48, 13px rows, soft shadow) so it never
              dominates the header, and dismissible by deliberate actions
              only: outside click, Escape (focus returns here), scrolling,
              tabbing out, nav-link click, or choosing an action. */}
          <div
            className="relative"
            onBlur={(e) => {
              if (exportOpen && !e.currentTarget.contains(e.relatedTarget as Node)) {
                setExportOpen(false);
              }
            }}
          >
            <button
              type="button"
              ref={exportButtonRef}
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              aria-controls="export-menu"
              className="glass-soft flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium text-slate-800 transition-all duration-300 ease-out-expo hover:border-teal-400/40 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-200"
            >
              <Download className="h-4 w-4 text-teal-600 dark:text-teal-300" />
              {t("nav.export")}
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-700 dark:text-slate-200 transition-transform ${exportOpen ? "rotate-180" : ""}`}
              />
            </button>
            {exportOpen && (
              <div
                id="export-menu"
                className="glass export-menu-in absolute right-0 top-full z-50 mt-1.5 w-48 origin-top-right overflow-hidden rounded-xl p-1 shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => doExport("png")}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-[13px] text-slate-800 transition-colors hover:bg-brand-400/10 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-brand-400/10 dark:hover:text-teal-200"
                >
                  <FileImage className="h-3.5 w-3.5 shrink-0 text-oil" />
                  {t("nav.export.png")}
                </button>
                <button
                  type="button"
                  onClick={() => doExport("csv")}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-[13px] text-slate-800 transition-colors hover:bg-brand-400/10 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-brand-400/10 dark:hover:text-teal-200"
                >
                  <FileText className="h-3.5 w-3.5 shrink-0 text-water" />
                  {t("nav.export.csv")}
                </button>
                <button
                  type="button"
                  onClick={() => doExport("md")}
                  className="flex w-full items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-left text-[13px] text-slate-800 transition-colors hover:bg-brand-400/10 hover:text-teal-700 dark:text-slate-100 dark:hover:bg-brand-400/10 dark:hover:text-teal-200"
                >
                  <FileCode2 className="h-3.5 w-3.5 shrink-0 text-teal-400 dark:text-teal-300" />
                  {t("nav.export.md")}
                </button>
              </div>
            )}
          </div>

        {/* GitHub */}
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label={t("nav.github")}
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-panel/5 text-slate-700 dark:text-slate-600 transition-all hover:border-line-strong hover:text-teal-600 dark:hover:text-teal-200"
        >
          <GithubIcon className="h-4.5 w-4.5" />
        </a>
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-panel/5 text-slate-800 dark:text-slate-100 md:hidden"
          onClick={() => setMobileOpen((v) => !v)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? t("nav.menu.close") : t("nav.menu.open")}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile panel */}
      {mobileOpen && (
        <div className="border-t border-line bg-panel/95 px-5 py-4 backdrop-blur-xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label={t("nav.mobile")}>
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100/50 hover:text-teal-600 dark:text-slate-100 dark:hover:bg-panel/10 dark:hover:text-teal-200"
              >
                {t(l.labelKey)}
              </a>
            ))}
          </nav>
          <div className="mt-3 flex items-center justify-end gap-2">
            <SettingsMenu />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => doExport("png")}
              aria-label={t("nav.download.png")}
              className="flex items-center justify-center gap-2 rounded-lg border border-line bg-panel/5 px-2 py-2.5 text-sm text-slate-800 dark:text-slate-100"
            >
              <FileImage className="h-4 w-4" /> PNG
            </button>
            <button
              type="button"
              onClick={() => doExport("csv")}
              aria-label={t("nav.download.csv")}
              className="flex items-center justify-center gap-2 rounded-lg border border-line bg-panel/5 px-2 py-2.5 text-sm text-slate-800 dark:text-slate-100"
            >
              <FileText className="h-4 w-4" /> CSV
            </button>
            <button
              type="button"
              onClick={() => doExport("md")}
              aria-label={t("nav.download.md")}
              className="flex items-center justify-center gap-2 rounded-lg border border-line bg-panel/5 px-2 py-2.5 text-sm text-slate-800 dark:text-slate-100"
            >
              <FileCode2 className="h-4 w-4" /> MD
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
