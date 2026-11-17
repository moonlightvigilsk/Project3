import type { HttpFetch } from '@project3/core/ports';

/**
 * The WebView's fetch as the core `HttpFetch` port (US-21). WebView2 uses the Windows proxy
 * settings; Wiktionary answers with CORS headers (`origin=*`), so no Rust HTTP client is needed.
 * The allowed hosts are listed in the CSP (src-tauri/tauri.conf.json, `connect-src`).
 */
export const desktopFetch: HttpFetch = (url, init) => fetch(url, init);
