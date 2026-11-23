import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { Translations } from '@/lib/i18n';
import type { Settings } from '@/types';
import { VOCAB_SYNC_NOW, type ExtensionSyncResult, type LastSync } from '@/lib/vocabulary/sync';

type Status = { kind: 'idle' } | { kind: 'syncing' } | { kind: 'done'; result: ExtensionSyncResult; at: number | null };

/** US-25: share the notebook with the desktop app (off by default), with a "Sync now" button. */
export function DesktopSyncSection({
  settings,
  saveSettings,
  t,
}: {
  settings: Settings;
  saveSettings: (s: Settings) => void | Promise<void>;
  t: Translations;
}) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  async function syncNow() {
    setStatus({ kind: 'syncing' });
    try {
      const reply = (await browser.runtime.sendMessage({ type: VOCAB_SYNC_NOW })) as
        | { success?: boolean; result?: ExtensionSyncResult; last?: LastSync | null }
        | undefined;
      setStatus({ kind: 'done', result: reply?.result ?? { status: 'offline' }, at: reply?.last?.at ?? null });
    } catch {
      setStatus({ kind: 'done', result: { status: 'offline' }, at: null });
    }
  }

  let message: { text: string; ok: boolean } | null = null;
  if (status.kind === 'syncing') message = { text: t.desktopSyncRunning, ok: true };
  else if (status.kind === 'done') {
    const r = status.result;
    const time = new Date(status.at ?? Date.now()).toLocaleTimeString(settings.uiLanguage, { hour: '2-digit', minute: '2-digit' });
    if (r.status === 'synced') message = { text: t.desktopSyncDone(time, r.received), ok: true };
    else if (r.status === 'offline') message = { text: t.desktopSyncOffline, ok: false };
    else if (r.status === 'error') message = { text: t.desktopSyncError(r.message), ok: false };
  }

  return (
    <div className="pt-2 border-t border-stone-border">
      <div className="flex items-start justify-between gap-4">
        <div>
          <label htmlFor="desktop-sync-enabled" className="block text-xs font-semibold text-ink-800 uppercase tracking-wider">
            {t.desktopSyncTitle}
          </label>
          <p className="text-[11px] text-ink-500 mt-1">{t.desktopSyncDesc}</p>
        </div>
        <input
          id="desktop-sync-enabled"
          type="checkbox"
          checked={settings.desktopSync}
          onChange={(e) => {
            setStatus({ kind: 'idle' });
            void saveSettings({ ...settings, desktopSync: e.target.checked });
          }}
          className="mt-1 w-4 h-4 accent-french-bordeaux"
        />
      </div>
      {settings.desktopSync && (
        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void syncNow()}
            disabled={status.kind === 'syncing'}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-border bg-parchment-100 text-xs font-medium text-ink-800 hover:border-ink-400 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-french-bordeaux"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {t.desktopSyncNow}
          </button>
          {message && (
            <p role="status" className={`text-[11px] ${message.ok ? 'text-ink-600' : 'text-french-bordeaux'}`}>
              {message.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
