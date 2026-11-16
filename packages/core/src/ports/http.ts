/**
 * The part of `fetch` core needs. Core never calls the global `fetch`: callers pass one in
 * (the extension passes the browser's, the desktop app may pass Tauri's HTTP client).
 * The global `fetch` of browsers and Node is assignable to `HttpFetch`.
 */

export interface HttpRequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
  credentials?: 'omit' | 'same-origin' | 'include';
}

export interface HttpResponse {
  readonly ok: boolean;
  readonly status: number;
  readonly statusText: string;
  json(): Promise<unknown>;
  text(): Promise<string>;
}

export type HttpFetch = (url: string, init?: HttpRequestInit) => Promise<HttpResponse>;
