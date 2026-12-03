import { useCallback, useEffect, useState } from "react";

const KEY = "shs-theme";
function readSaved() { try { return localStorage.getItem(KEY); } catch { return null; } }
export function initialTheme() {
  const saved = readSaved();
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#0b0d0b" : "#111111");
}
export function useTheme() {
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme || initialTheme());
  useEffect(() => { applyTheme(theme); }, [theme]);
  const toggle = useCallback(() => setTheme(current => {
    const next = current === "dark" ? "light" : "dark";
    try { localStorage.setItem(KEY, next); } catch { /* private mode: keep for this visit only */ }
    return next;
  }), []);
  return [theme, toggle];
}
