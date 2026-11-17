import type { ThemePreference } from './settings';

/**
 * Sets `data-theme` on <html>: packages/theme/theme.css swaps the colour tokens for it.
 * "system" removes the attribute, so `prefers-color-scheme` (the Windows setting) decides.
 */
export function applyTheme(theme: ThemePreference): void {
  const root = document.documentElement;
  if (theme === 'system') delete root.dataset.theme;
  else root.dataset.theme = theme;
}
