"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const STORAGE_KEY = "tecno.theme";

export type ThemeMode = "light" | "dark" | "system" | "cny" | "christmas";
export type ResolvedTheme = "light" | "dark";

const THEME_MODES: readonly ThemeMode[] = ["light", "dark", "system", "cny", "christmas"];

export interface ThemeContextValue {
  /** Resolved theme ("light" | "dark") — backward compatible. Festive modes resolve to "dark". */
  theme: ResolvedTheme;
  /** Raw user-selected mode, including "system", "cny" and "christmas". */
  mode: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "system";
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored !== null && (THEME_MODES as readonly string[]).includes(stored)) return stored as ThemeMode;
  } catch {
    // ignore storage errors
  }
  return "system";
}

function systemPrefersDark(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolve(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") return systemPrefersDark() ? "dark" : "light";
  if (mode === "cny" || mode === "christmas") return "dark";
  return mode;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredMode());
  const [resolved, setResolved] = useState<ResolvedTheme>(() => resolve(readStoredMode()));

  // Apply class + track system preference when in system mode
  useEffect(() => {
    if (typeof window === "undefined") return;

    const apply = () => {
      const next = resolve(mode);
      setResolved(next);
      const root = document.documentElement;
      root.classList.toggle("dark", next === "dark");
      root.classList.toggle("theme-cny", mode === "cny");
      root.classList.toggle("theme-christmas", mode === "christmas");
      root.dataset.theme = mode;
    };
    apply();

    try {
      window.localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }

    if (mode !== "system" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => apply();
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [mode]);

  const setMode = useCallback((newMode: ThemeMode) => {
    setModeState(newMode);
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => (resolve(prev) === "dark" ? "light" : "dark"));
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({
    theme: resolved,
    mode,
    setTheme: setMode,
    setMode,
    toggleTheme,
  }), [resolved, mode, setMode, toggleTheme]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
