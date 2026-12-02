import { useEffect } from "react";
import { listen } from "@tauri-apps/api/event";
import { THEME_EVENT, applyTheme, isTheme, resolveTheme } from "../../theme";

/**
 * Keep the plot window on the main window's theme: the saved choice or OS
 * preference on open and on focus, and live toggles from the main window.
 */
export function usePlotTheme(): void {
  useEffect(() => {
    const applySharedTheme = () => applyTheme(resolveTheme());
    applySharedTheme();
    window.addEventListener("storage", applySharedTheme);
    window.addEventListener("focus", applySharedTheme);
    let disposed = false;
    let unlisten: (() => void) | undefined;
    void listen<string>(THEME_EVENT, ({ payload }) => {
      if (isTheme(payload)) applyTheme(payload);
    }).then((dispose) => {
      if (disposed) dispose();
      else unlisten = dispose;
    });
    return () => {
      disposed = true;
      window.removeEventListener("storage", applySharedTheme);
      window.removeEventListener("focus", applySharedTheme);
      unlisten?.();
    };
  }, []);
}
