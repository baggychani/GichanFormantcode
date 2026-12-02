import { useCallback, useEffect, useState } from "react";
import { emit } from "@tauri-apps/api/event";
import {
  THEME_EVENT,
  THEME_STORAGE_KEY,
  type Theme,
  applyTheme,
  readSavedTheme,
  resolveTheme,
} from "../../theme";

export type { Theme };

function initialTheme(): Theme {
  const theme = resolveTheme();
  applyTheme(theme);
  return theme;
}

export function useThemePreference() {
  const [theme, setTheme] = useState<Theme>(initialTheme);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const syncSystemTheme = (event: MediaQueryListEvent) => {
      if (readSavedTheme()) return;
      setTheme(event.matches ? "dark" : "light");
    };
    media.addEventListener?.("change", syncSystemTheme);
    return () => media.removeEventListener?.("change", syncSystemTheme);
  }, []);

  useEffect(() => {
    applyTheme(theme);
    // Only an explicit toggle persists a preference. OS changes continue to
    // apply until the user chooses a theme in the app.
    void emit(THEME_EVENT, theme);
  }, [theme]);

  const toggleThemePreference = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === "dark" ? "light" : "dark";
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
      return next;
    });
  }, []);

  return { theme, toggleThemePreference };
}
