"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

/**
 * Light / dark, owned once for the document. A per-device preference, so it
 * lives in localStorage (not the Setting row): the head script in layout.tsx
 * stamps `data-theme` before first paint, and this provider only mirrors it and
 * flips it. With nothing stored the OS preference decides.
 */
export type Theme = "dark" | "light";
export const THEME_KEY = "te-theme";

/** Runs in <head> before paint — keep it dependency-free and exception-proof. */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.dataset.theme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute("content",t==="light"?"#F2F5F8":"#0A1F2B")}catch(e){}})();`;

const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: "dark", toggle: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
  // "dark" on the server and first client render (matches the markup); the real
  // value is read from the stamped attribute right after mount.
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  }, []);

  const toggle = useCallback(() => {
    const next: Theme = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "light" ? "#F2F5F8" : "#0A1F2B");
    try { localStorage.setItem(THEME_KEY, next); } catch { /* private mode: lasts for the session */ }
    setTheme(next);
  }, []);

  return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}
