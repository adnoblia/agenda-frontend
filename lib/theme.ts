export type Theme = "light" | "dark";

const KEY = "agenda-theme";

/** El tema por defecto es claro, pase lo que pase con la preferencia del sistema. */
export const DEFAULT_THEME: Theme = "light";

export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return DEFAULT_THEME;
  return window.localStorage.getItem(KEY) === "dark" ? "dark" : DEFAULT_THEME;
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.localStorage.setItem(KEY, theme);
}

/** Script inline para pegar en <head>: fija el tema antes del primer pintado, sin flash. */
export const THEME_INIT_SCRIPT = `
(function () {
  try {
    var t = window.localStorage.getItem('${KEY}') === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = t;
  } catch (e) {
    document.documentElement.dataset.theme = 'light';
  }
})();
`;
