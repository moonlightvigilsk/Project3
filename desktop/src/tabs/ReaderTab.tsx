import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../app-context';
import { forwardedShortcut, isDark, readerAvailability, readerUrl, shownMessage, themeMessage, type ReaderView } from '../reader/embed';
import type { SyncStatus } from '../sync/desktop-sync';

/**
 * Reader, Grammar and Notebook tabs (US-26): one view of the reading web app (frontend/) each,
 * in a same-origin iframe. The iframe is created the first time the tab is shown once the
 * bundled backend answers, then stays (the tab keeps its state, like the other tabs).
 */
export function ReaderTab({ view, label, active }: { view: ReaderView; label: string; active: boolean }) {
  const { settings, t } = useApp();
  const backend = useBackendStatus();
  const availability = readerAvailability(backend);
  const [opened, setOpened] = useState(false);
  useEffect(() => {
    if (active && availability.state === 'ready') setOpened(true);
  }, [active, availability.state]);

  const systemDark = useSystemDark();
  const dark = isDark(settings.theme, systemDark);
  const frame = useRef<HTMLIFrameElement>(null);
  // The theme at creation goes in the URL; later changes are sent (a new URL would reload it).
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    if (opened && !src) setSrc(readerUrl(view, dark));
  }, [opened, src, view, dark]);
  const sendTheme = useCallback(() => {
    frame.current?.contentWindow?.postMessage(themeMessage(dark), window.location.origin);
  }, [dark]);
  useEffect(sendTheme, [sendTheme]);
  // Shown again (the iframe kept from before): the notebook reloads.
  const wasActive = useRef(active);
  useEffect(() => {
    if (active && !wasActive.current) frame.current?.contentWindow?.postMessage(shownMessage(), window.location.origin);
    wasActive.current = active;
  }, [active]);

  const onLoad = () => {
    sendTheme(); // in case the theme changed while it loaded
    const inner = frame.current?.contentWindow;
    inner?.addEventListener('keydown', (e) => {
      const init = forwardedShortcut(e);
      if (!init) return;
      e.preventDefault();
      window.dispatchEvent(new KeyboardEvent('keydown', init));
    });
  };

  if (!src) {
    const message =
      availability.state === 'portTaken' ? t.readerPortTaken(availability.port)
      : availability.state === 'failed' ? t.readerFailed
      : t.readerStarting;
    return (
      <div className="mx-auto max-w-4xl px-6 py-8">
        <p role={availability.state === 'waiting' || availability.state === 'ready' ? 'status' : 'alert'} className="text-sm text-ink-700">
          {message}
          {availability.state === 'failed' && <span className="block text-xs text-ink-500">{availability.message}</span>}
        </p>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      {settings.uiLanguage !== 'vi' && <p className="border-b border-stone-border bg-parchment-50 px-6 py-1.5 text-xs text-ink-500">{t.readerVietnameseOnly}</p>}
      <iframe ref={frame} src={src} title={label} onLoad={onLoad} className="block min-h-0 w-full flex-1 border-0" />
    </div>
  );
}

/** Status of the bundled backend, from the notebook sync that already polls it (US-25). */
function useBackendStatus(): SyncStatus['backend'] {
  const { services } = useApp();
  const sync = services.sync;
  const [backend, setBackend] = useState(() => sync?.status().backend ?? null);
  useEffect(() => {
    if (!sync) return;
    setBackend(sync.status().backend);
    return sync.subscribe((status) => setBackend(status.backend));
  }, [sync]);
  return backend;
}

/** Windows dark mode (for the "system" theme). */
function useSystemDark(): boolean {
  const query = '(prefers-color-scheme: dark)';
  const [dark, setDark] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setDark(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return dark;
}
