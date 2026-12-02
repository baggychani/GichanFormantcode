import { afterEach, describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY, applyTheme, readSavedTheme, resolveTheme } from "./theme";

function mockSystemTheme(preferred: "light" | "dark" | null) {
  const original = window.matchMedia;
  const spy = vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    ...original(query),
    matches: preferred !== null && query === `(prefers-color-scheme: ${preferred})`,
  }));
  return () => spy.mockRestore();
}

describe("theme", () => {
  afterEach(() => {
    window.localStorage.clear();
  });

  it("uses the theme saved in the app before the OS preference", () => {
    const restore = mockSystemTheme("dark");
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");

    expect(resolveTheme()).toBe("light");
    restore();
  });

  it("ignores an unrecognised saved value", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");

    expect(readSavedTheme()).toBeNull();
  });

  it("follows an OS light preference and falls back to dark otherwise", () => {
    let restore = mockSystemTheme("light");
    expect(resolveTheme()).toBe("light");
    restore();

    // Main and plot windows must agree when the OS reports no preference.
    restore = mockSystemTheme(null);
    expect(resolveTheme()).toBe("dark");
    restore();
  });

  it("applies the theme to the document root", () => {
    applyTheme("light");

    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });
});
