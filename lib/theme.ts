export type Theme = "dark" | "light";

const STORAGE_KEY = "theme";

export const THEME_INIT_SCRIPT = `try{document.documentElement.dataset.theme=localStorage.getItem("${STORAGE_KEY}")==="light"?"light":"dark"}catch{}`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(STORAGE_KEY, theme);
}
