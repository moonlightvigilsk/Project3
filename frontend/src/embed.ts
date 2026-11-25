/**
 * Embedded mode (US-26): the desktop app shows each view of this app in its own tab, in a
 * same-origin iframe (`reader/index.html?embed=1&view=…&theme=…`). The desktop tab bar replaces
 * the Header, and the desktop theme (light / dark) replaces the app's own toggle.
 */

export type EmbedView = 'reader' | 'catalog' | 'stats'

export interface EmbedConfig {
  view: EmbedView
  dark: boolean
}

const VIEWS: readonly EmbedView[] = ['reader', 'catalog', 'stats']

/** Message the desktop window sends when its theme changes: `{ type, dark }`. */
export const THEME_MESSAGE = 'tc:reader-theme'

/** `?embed=1&view=catalog&theme=dark` → config; null when the app runs on its own. */
export function readEmbedConfig(search: string): EmbedConfig | null {
  const params = new URLSearchParams(search)
  if (params.get('embed') !== '1') return null
  const view = params.get('view') as EmbedView | null
  return {
    view: view && VIEWS.includes(view) ? view : 'reader',
    dark: params.get('theme') === 'dark',
  }
}

/** Theme sent by the embedding window, or null for any other message. */
export function themeFromMessage(data: unknown): boolean | null {
  if (typeof data !== 'object' || data === null) return null
  const { type, dark } = data as { type?: unknown; dark?: unknown }
  return type === THEME_MESSAGE && typeof dark === 'boolean' ? dark : null
}

/**
 * Desktop build: no Google Fonts. The app's CSP only allows its own files, and nothing should
 * leave the computer; the font stacks fall back to Georgia / Segoe UI.
 */
export function stripRemoteFonts(html: string): string {
  return html.replace(/[ \t]*<link\b[^>]*\bhref="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\r?\n?/g, '')
}
