"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { DEFAULT_FONT_KEY, FONTS, getFont, type FontOption } from "../lib/fonts";

const STORAGE_KEY = "tecno.font";

export interface FontContextValue {
  fontKey: string;
  setFontKey: (k: string) => void;
  fonts: FontOption[];
  current: FontOption;
}
const FontContext = createContext<FontContextValue | undefined>(undefined);

/**
 * Fonts are self-hosted via Fontsource (`app/fonts.css`) — this provider
 * only re-points the `--font-sans` / `--font-display` CSS variables.
 * It never injects a third-party stylesheet. Legacy stored keys from
 * the previous Google-Fonts picker miss `FONTS` and fall back to the
 * Signal Geist default (and are overwritten below).
 */
export function FontProvider({ children }: { children: React.ReactNode }) {
  const [fontKey, setFontKeyState] = useState<string>(DEFAULT_FONT_KEY);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored && FONTS.some((f) => f.key === stored)) setFontKeyState(stored);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    const font = getFont(fontKey);
    document.documentElement.style.setProperty("--font-sans", font.sans);
    document.documentElement.style.setProperty("--font-display", font.display);
    try {
      window.localStorage.setItem(STORAGE_KEY, font.key);
    } catch {
      /* ignore */
    }
  }, [fontKey]);

  const setFontKey = useCallback((k: string) => {
    if (FONTS.some((f) => f.key === k)) setFontKeyState(k);
  }, []);

  const value = useMemo<FontContextValue>(
    () => ({ fontKey, setFontKey, fonts: FONTS, current: getFont(fontKey) }),
    [fontKey, setFontKey],
  );
  return <FontContext.Provider value={value}>{children}</FontContext.Provider>;
}

export function useFont(): FontContextValue {
  const ctx = useContext(FontContext);
  if (!ctx) throw new Error("useFont must be used within a FontProvider");
  return ctx;
}
