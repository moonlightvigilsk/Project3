// Runtime globals core may use. tsconfig.json has no DOM lib and no @types, so anything not
// declared here is a compile error in src/ (window, document, chrome, browser, process...).
// Only declare globals that exist in browsers, extension service workers, WebView2 (Tauri)
// and Node 18+, with the members core uses. Tests (tsconfig.test.json) use Node's types instead.

/** Passed through to the caller's fetch (ports/http.ts). */
interface AbortSignal {
  readonly aborted: boolean;
}

/** Diagnostics only (suggestions/resolve.ts warns about suggestions it cannot place). */
interface Console {
  warn(...data: unknown[]): void;
}
declare var console: Console;
