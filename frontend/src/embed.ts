/**
 * Embedded mode (US-26): the desktop app shows each view of this app in its own tab, in a
 * same-origin iframe (`reader/index.html?embed=1&view=…&theme=…`). The desktop tab bar replaces
 * the Header, and the desktop theme (light / dark) replaces the app's own toggle.
 */

import type { Document } from './types'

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

/** Message the desktop window sends when it shows the tab again: `{ type }`. */
export const SHOWN_MESSAGE = 'tc:reader-shown'

export function isShownMessage(data: unknown): boolean {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === SHOWN_MESSAGE
}

/**
 * The web app shares the open document between its views (grammar: sentences from the book;
 * practice: linked to it). Embedded, each view is its own page: the reader view tells the others
 * on this channel which document is open, `{ type: DOCUMENT_MESSAGE, document }` (null: none),
 * and answers DOCUMENT_ASK, which a view sends when it starts.
 */
export const DOCUMENT_CHANNEL = 'tc-reader'
export const DOCUMENT_MESSAGE = 'tc:reader-document'
export const DOCUMENT_ASK = { type: 'tc:reader-document-ask' } as const

export function documentMessage(document: Document | null): { type: typeof DOCUMENT_MESSAGE; document: Document | null } {
  return { type: DOCUMENT_MESSAGE, document }
}

export function isDocumentAsk(data: unknown): boolean {
  return typeof data === 'object' && data !== null && (data as { type?: unknown }).type === DOCUMENT_ASK.type
}

/** Open document from a channel message (null: none), or undefined for any other message. */
export function documentFromMessage(data: unknown): Document | null | undefined {
  if (typeof data !== 'object' || data === null) return undefined
  const { type, document } = data as { type?: unknown; document?: unknown }
  if (type !== DOCUMENT_MESSAGE) return undefined
  if (document === null) return null
  if (typeof document !== 'object' || document === undefined) return undefined
  const { id, title } = document as { id?: unknown; title?: unknown }
  return typeof id === 'number' && typeof title === 'string' ? (document as Document) : undefined
}

/**
 * Desktop build: no Google Fonts. The app's CSP only allows its own files, and nothing should
 * leave the computer; the font stacks fall back to Cambria / Segoe UI.
 */
export function stripRemoteFonts(html: string): string {
  return html.replace(/[ \t]*<link\b[^>]*\bhref="https:\/\/fonts\.(?:googleapis|gstatic)\.com[^"]*"[^>]*>\r?\n?/g, '')
}
