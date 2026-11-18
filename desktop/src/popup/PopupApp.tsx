import { useEffect, useState } from 'react';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';

/** What Rust sends with each use of the look-up shortcut (src-tauri/src/popup.rs). */
interface PopupRequest {
  seq: number;
  text: string | null;
}

/** Look-up popup (US-22). Placeholder: shows the selected text. */
export function PopupApp() {
  const [request, setRequest] = useState<PopupRequest | null>(null);

  useEffect(() => {
    void invoke<PopupRequest>('popup_request').then((r) => setRequest((cur) => (cur && cur.seq >= r.seq ? cur : r)));
    const stop = listen<PopupRequest>('popup:lookup', (e) => setRequest(e.payload));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') void getCurrentWindow().hide();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      void stop.then((f) => f());
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <main className="p-4" data-seq={request?.seq ?? 0}>
      <p id="popup-text">{request?.text ?? ''}</p>
    </main>
  );
}
