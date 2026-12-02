/** Theme rules shared by the main window and the plot window. */

export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "gichanformant-theme";
/** Tauri event the main window emits so open plot windows follow its theme. */
export const THEME_EVENT = "gichan-theme";

export function isTheme(value: unknown): value is Theme {
  return value === "dark" || value === "light";
}

/** The theme the user chose in the app, or null while following the OS. */
export function readSavedTheme(): Theme | null {
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return isTheme(saved) ? saved : null;
}

/** Saved choice first; otherwise the OS preference, dark unless it asks for light. */
export function resolveTheme(): Theme {
  return readSavedTheme()
    ?? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}
