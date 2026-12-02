import { useEffect, useRef, useState } from "react";
import { ChevronDown, Download, FileCode2, FileImage, FileText, Menu, X } from "lucide-react";
import Logo from "./Logo";
import { GithubIcon } from "./icons";
import { EVENTS, emit } from "../lib/events";
import { alertCopy } from "../i18n/alerts";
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
  const { t, language } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (exportRef.current && !exportRef.current.contains(e.target as Node)) {
        setExportOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExportOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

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
      className={`sticky top-0 z-50 border-b transition-all duration-300 ${
        scrolled
          ? "border-line bg-base/85 backdrop-blur-xl shadow-[0_8px_30px_rgba(0,0,0,0.35)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.5)]"
          : "border-transparent bg-base/40 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Logo onClick={() => setMobileOpen(false)} />

        {/* Desktop nav */}
        <nav className="hidden items-center gap-1 md:flex" aria-label={t("nav.primary")}>
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100/50 hover:text-teal-600 dark:text-slate-100 dark:hover:bg-panel/10 dark:hover:text-teal-200"
            >
              {t(l.labelKey)}
            </a>
          ))}
          <a href="/#alerts" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-300" onClick={() => setMobileOpen(false)}>{alertCopy[language].nav}</a>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {/* Settings (currency, theme, fonts, units) */}
          <SettingsMenu />

          {/* Export dropdown */}
          <div className="relative" ref={exportRef}>
            <button
              type="button"
              onClick={() => setExportOpen((v) => !v)}
              aria-expanded={exportOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 rounded-lg border border-line bg-panel/5 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 transition-all duration-200 hover:border-teal-400/40 hover:text-teal-600 dark:hover:text-teal-200"
            >
              <Download className="h-4 w-4 text-teal-600 dark:text-teal-300" />
              {t("nav.export")}
              <ChevronDown
                className={`h-3.5 w-3.5 text-slate-700 dark:text-slate-200 transition-transform ${exportOpen ? "rotate-180" : ""}`}
              />
            </button>
            {exportOpen && (
              <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-xl border border-line bg-panel shadow-2xl shadow-slate-900/50 dark:shadow-slate-900/50 dark:shadow-slate-900/5 dark:shadow-black/50">
                <button
                  type="button"
                  onClick={() => doExport("png")}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-800 transition-colors hover:bg-teal-400/10 hover:text-teal-600 dark:text-slate-100 dark:hover:bg-teal-400/10 dark:hover:text-teal-200"
                >
                  <FileImage className="h-4 w-4 text-oil" />
                  {t("nav.export.png")}
                </button>
                <button
                  type="button"
                  onClick={() => doExport("csv")}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-800 transition-colors hover:bg-teal-400/10 hover:text-teal-600 dark:text-slate-100 dark:hover:bg-teal-400/10 dark:hover:text-teal-200"
                >
                  <FileText className="h-4 w-4 text-water" />
                  {t("nav.export.csv")}
                </button>
                <button
                  type="button"
                  onClick={() => doExport("md")}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm text-slate-800 transition-colors hover:bg-teal-400/10 hover:text-teal-600 dark:text-slate-100 dark:hover:bg-teal-400/10 dark:hover:text-teal-200"
                >
                  <FileCode2 className="h-4 w-4 text-teal-400 dark:text-teal-300" />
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
            <a href="/#alerts" className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:text-teal-600 dark:text-slate-400 dark:hover:text-teal-300" onClick={() => setMobileOpen(false)}>{alertCopy[language].nav}</a>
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
