import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import App from '../App'
import indexHtml from '../../index.html?raw'
import { api } from '../services/api'
import {
  DOCUMENT_ASK,
  DOCUMENT_CHANNEL,
  DOCUMENT_MESSAGE,
  SHOWN_MESSAGE,
  THEME_MESSAGE,
  documentFromMessage,
  isShownMessage,
  readEmbedConfig,
  stripRemoteFonts,
  themeFromMessage,
} from '../embed'
import type { Document, GrammarRuleMetadata } from '../types'

vi.mock('../services/api', () => ({
  api: {
    listDocuments: vi.fn(),
    listGrammarRules: vi.fn(),
    getDocumentSentences: vi.fn(),
    getDocumentSections: vi.fn(),
    getVocabularyStatusMap: vi.fn(),
    mineExamples: vi.fn(),
    getPracticeStats: vi.fn(),
    getPracticeHistory: vi.fn(),
  },
}))

const doc: Document = {
  id: 7,
  title: 'Le Petit Prince',
  filename: 'prince.txt',
  file_type: 'text',
  total_words: 50,
  total_sentences: 3,
}

const rule: GrammarRuleMetadata = {
  id: 'futur_proche',
  name: 'Futur proche',
  category: 'Thì',
  level: 'A1',
  formula: 'aller + infinitif',
  description: 'Sắp làm gì',
  key_points: [],
  conjugation_table: {},
  examples: ['Je vais partir.'],
}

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

  it('documentFromMessage reads the open document (or none), and nothing else', () => {
    expect(documentFromMessage({ type: DOCUMENT_MESSAGE, document: doc })).toEqual(doc)
    expect(documentFromMessage({ type: DOCUMENT_MESSAGE, document: null })).toBeNull()
    expect(documentFromMessage({ type: DOCUMENT_MESSAGE, document: { title: 'x' } })).toBeUndefined()
    expect(documentFromMessage({ type: DOCUMENT_MESSAGE })).toBeUndefined()
    expect(documentFromMessage({ type: THEME_MESSAGE, dark: true })).toBeUndefined()
    expect(documentFromMessage(DOCUMENT_ASK)).toBeUndefined()
    expect(documentFromMessage(null)).toBeUndefined()
  })

  it('isShownMessage only accepts the tab shown message', () => {
    expect(isShownMessage({ type: SHOWN_MESSAGE })).toBe(true)
    expect(isShownMessage({ type: THEME_MESSAGE, dark: true })).toBe(false)
    expect(isShownMessage(SHOWN_MESSAGE)).toBe(false)
    expect(isShownMessage(null)).toBe(false)
  })

  describe('App', () => {
    // Stands for the other tabs of the desktop window.
    let channel: BroadcastChannel
    let received: unknown[]

    beforeEach(() => {
      vi.clearAllMocks()
      vi.mocked(api.listDocuments).mockResolvedValue([])
      vi.mocked(api.listGrammarRules).mockResolvedValue([])
      vi.mocked(api.getDocumentSentences).mockResolvedValue([])
      vi.mocked(api.getDocumentSections).mockResolvedValue([])
      vi.mocked(api.getVocabularyStatusMap).mockResolvedValue({})
      vi.mocked(api.mineExamples).mockResolvedValue({ document_id: 7, document_title: doc.title, rule_id: rule.id, total_mined: 0, examples: [] })
      vi.mocked(api.getPracticeStats).mockResolvedValue({ total_attempts: 0, correct_attempts: 0, accuracy_rate: 0, average_score: 0, rules_breakdown: {} })
      vi.mocked(api.getPracticeHistory).mockResolvedValue([])
      localStorage.clear()
      received = []
      channel = new BroadcastChannel(DOCUMENT_CHANNEL)
      channel.onmessage = (e) => received.push(e.data)
    })

    afterEach(() => {
      channel.close()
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

    it('the grammar tab asks which document the reader tab has open, and uses it', async () => {
      vi.mocked(api.listGrammarRules).mockResolvedValue([rule])
      window.history.replaceState(null, '', '/?embed=1&view=catalog')
      render(<App />)
      await waitFor(() => expect(received).toContainEqual(DOCUMENT_ASK))

      channel.postMessage({ type: DOCUMENT_MESSAGE, document: doc })
      fireEvent.click(await screen.findByText('Chi tiết & Bảng chia'))
      // Sentences of the open book, as in the web app (GrammarDetailModal).
      await waitFor(() => expect(api.mineExamples).toHaveBeenCalledWith(7, 'futur_proche', 20))
    })

    it('the reader tab tells the other tabs which document is open, also when asked', async () => {
      vi.mocked(api.listDocuments).mockResolvedValue([doc])
      window.history.replaceState(null, '', '/?embed=1&view=reader')
      render(<App />)
      fireEvent.click(await screen.findByText(doc.title))
      await waitFor(() => expect(received).toContainEqual({ type: DOCUMENT_MESSAGE, document: doc }))

      received = []
      channel.postMessage(DOCUMENT_ASK)
      await waitFor(() => expect(received).toEqual([{ type: DOCUMENT_MESSAGE, document: doc }]))
    })

    it('the notebook tab reloads when the desktop shows it again (only from the window that embeds it)', async () => {
      window.history.replaceState(null, '', '/?embed=1&view=stats')
      render(<App />)
      await waitFor(() => expect(api.getPracticeStats).toHaveBeenCalledTimes(1))

      const send = (origin: string) =>
        act(() => {
          window.dispatchEvent(new MessageEvent('message', { data: { type: SHOWN_MESSAGE }, origin, source: window.parent }))
        })
      send('https://example.com')
      send(window.location.origin)
      await waitFor(() => expect(api.getPracticeStats).toHaveBeenCalledTimes(2))
    })

    it('runs on its own as before: header shown, theme remembered', async () => {
      render(<App />)
      expect(screen.getByText('Grammaire en Contexte')).toBeInTheDocument()
      await waitFor(() => expect(api.listDocuments).toHaveBeenCalledTimes(1))
      expect(localStorage.getItem('french_learning_theme')).not.toBeNull()
    })
  })
})
