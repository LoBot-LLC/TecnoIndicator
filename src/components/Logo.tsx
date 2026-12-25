import { LoBotIcon, TecnoIndicatorIcon } from "./icons";
import { useLanguage } from "../i18n/LanguageContext";

interface LogoProps {
  onClick?: () => void;
  variant?: "tecnoindicator" | "lobot";
}

export default function Logo({ onClick, variant = "tecnoindicator" }: LogoProps) {
  const { t } = useLanguage();
  if (variant === "lobot") {
    return (
      <a
        href="#top"
        onClick={onClick}
        className="group inline-flex items-center gap-3"
        aria-label={t("logo.homeLobot")}
      >
        <span className="glass-soft flex h-10 w-10 items-center justify-center rounded-full text-teal-700 transition-transform duration-300 ease-out-expo group-hover:scale-105 dark:text-teal-300">
          <LoBotIcon className="h-10 w-10" />
        </span>
        <span className="font-display text-lg text-slate-900 dark:text-white">
          LoBot
        </span>
      </a>
    );
  }

  return (
    <a
      href="#top"
      onClick={onClick}
      className="group inline-flex items-center gap-2.5"
      aria-label={t("logo.homeTecno")}
    >
      <span className="flex h-9 w-9 items-center justify-center">
        <TecnoIndicatorIcon className="h-9 w-9 text-teal-400 dark:text-teal-300" />
      </span>
      <span className="font-display text-[15px] font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        LoBot
        <span className="text-teal-400 dark:text-teal-300"> TecnoIndicator</span>
      </span>
    </a>
  );
}
