import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import App from '../App'
import indexHtml from '../../index.html?raw'
import { api } from '../services/api'
import { THEME_MESSAGE, readEmbedConfig, stripRemoteFonts, themeFromMessage } from '../embed'

vi.mock('../services/api', () => ({
  api: {
    listDocuments: vi.fn(),
    listGrammarRules: vi.fn(),
  },
}))

describe('US-26 - embedded in the desktop app', () => {
  describe('readEmbedConfig', () => {
    it('is null when the app runs on its own', () => {
      expect(readEmbedConfig('')).toBeNull()
      expect(readEmbedConfig('?view=catalog')).toBeNull()
      expect(readEmbedConfig('?embed=0&view=catalog')).toBeNull()
    })

    it('reads the view and the theme', () => {
      expect(readEmbedConfig('?embed=1&view=catalog&theme=dark')).toEqual({ view: 'catalog', dark: true })
      expect(readEmbedConfig('?embed=1&view=stats&theme=light')).toEqual({ view: 'stats', dark: false })
    })

    it('falls back to the reader and the light theme', () => {
      expect(readEmbedConfig('?embed=1')).toEqual({ view: 'reader', dark: false })
      expect(readEmbedConfig('?embed=1&view=vocab&theme=blue')).toEqual({ view: 'reader', dark: false })
    })
  })

  it('themeFromMessage only accepts the theme message', () => {
    expect(themeFromMessage({ type: THEME_MESSAGE, dark: true })).toBe(true)
    expect(themeFromMessage({ type: THEME_MESSAGE, dark: false })).toBe(false)
    expect(themeFromMessage({ type: THEME_MESSAGE, dark: 'yes' })).toBeNull()
    expect(themeFromMessage({ type: 'other', dark: true })).toBeNull()
    expect(themeFromMessage('dark')).toBeNull()
    expect(themeFromMessage(null)).toBeNull()
  })

  it('stripRemoteFonts removes the Google Fonts links of index.html and nothing else', () => {
    const html = indexHtml
    expect(html).toContain('fonts.googleapis.com')
    const out = stripRemoteFonts(html)
    expect(out).not.toMatch(/fonts\.(googleapis|gstatic)\.com/)
    expect(out).toContain('<script type="module" src="/src/main.tsx"></script>')
    expect(out).toContain('<meta charset="UTF-8" />')
    expect(out).toContain('<div id="root"></div>')
  })

  describe('App', () => {
    beforeEach(() => {
      vi.clearAllMocks()
      vi.mocked(api.listDocuments).mockResolvedValue([])
      vi.mocked(api.listGrammarRules).mockResolvedValue([])
      localStorage.clear()
    })

    afterEach(() => {
      window.history.replaceState(null, '', '/')
      document.documentElement.classList.remove('dark')
      document.body.classList.remove('dark')
    })

    it('shows only the requested view, without the header, and skips the document list', async () => {
      window.history.replaceState(null, '', '/?embed=1&view=catalog&theme=light')
      render(<App />)
      expect(await screen.findByText('Chủ điểm ngữ pháp tiếng Pháp')).toBeInTheDocument()
      expect(screen.queryByText('Grammaire en Contexte')).toBeNull()
      expect(screen.queryByText('Đang tải dữ liệu...')).toBeNull()
      expect(api.listDocuments).not.toHaveBeenCalled()
    })

    it('loads the document list in the reader view', async () => {
      window.history.replaceState(null, '', '/?embed=1&view=reader')
      render(<App />)
      expect(await screen.findByText('Tải lên tài liệu đầu tiên')).toBeInTheDocument()
      expect(api.listDocuments).toHaveBeenCalledTimes(1)
      expect(screen.queryByText('Grammaire en Contexte')).toBeNull()
    })

    it('follows the desktop theme from the URL and from messages, and remembers nothing', async () => {
      window.history.replaceState(null, '', '/?embed=1&view=stats&theme=dark')
      render(<App />)
      await waitFor(() => expect(document.documentElement.classList.contains('dark')).toBe(true))

      const send = (data: unknown, origin = window.location.origin) =>
        act(() => {
          window.dispatchEvent(new MessageEvent('message', { data, origin, source: window.parent }))
        })

      send({ type: THEME_MESSAGE, dark: false })
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      // Another origin cannot change it.
      send({ type: THEME_MESSAGE, dark: true }, 'https://example.com')
      expect(document.documentElement.classList.contains('dark')).toBe(false)
      send({ type: THEME_MESSAGE, dark: true })
      expect(document.documentElement.classList.contains('dark')).toBe(true)

      expect(localStorage.getItem('french_learning_theme')).toBeNull()
    })

    it('runs on its own as before: header shown, theme remembered', async () => {
      render(<App />)
      expect(screen.getByText('Grammaire en Contexte')).toBeInTheDocument()
      await waitFor(() => expect(api.listDocuments).toHaveBeenCalledTimes(1))
      expect(localStorage.getItem('french_learning_theme')).not.toBeNull()
    })
  })
})
