const STORAGE_KEY = "umless-theme";

/**
 * Runs before the first paint, so the page never flashes the wrong theme. Follows the
 * system until someone picks a theme. The try is for browsers that block storage.
 */
export const THEME_SCRIPT = `(() => {
  let theme = null;
  try { theme = localStorage.getItem("${STORAGE_KEY}"); } catch {}
  const dark = theme ? theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.classList.toggle("dark", dark);
})()`;

export const isDark = () => document.documentElement.classList.contains("dark");

export function toggleTheme() {
  const dark = !isDark();
  const apply = () => document.documentElement.classList.toggle("dark", dark);
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // One crossfade of the whole page, rather than every element fading on its own.
  if (document.startViewTransition && !still) document.startViewTransition(() => void apply());
  else apply();
  try {
    localStorage.setItem(STORAGE_KEY, dark ? "dark" : "light");
  } catch {
    // Storage is blocked: the choice lasts until the page is closed.
  }
}

/** For canvases, which don't repaint by themselves. Returns the cleanup. */
export function onThemeChange(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributeFilter: ["class"] });
  return () => observer.disconnect();
}
