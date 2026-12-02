export const THEMES = ["dark", "light", "pink"] as const;

export type Theme = (typeof THEMES)[number];

const STORAGE_KEY = "theme";

export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${STORAGE_KEY}");document.documentElement.dataset.theme=${JSON.stringify(THEMES)}.indexOf(t)>-1?t:"dark"}catch{}`;

export function currentTheme(): Theme {
  const theme = document.documentElement.dataset.theme;
  return THEMES.find((t) => t === theme) ?? "dark";
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem(STORAGE_KEY, theme);
}
