// Runtime globals core may use. tsconfig.json has no DOM lib and no @types, so anything not
// declared here is a compile error in src/ (window, document, chrome, browser, process...).
// Only declare globals that exist in browsers, extension service workers, WebView2 (Tauri)
// and Node 18+, with the members core uses. Tests (tsconfig.test.json) use Node's types instead.

/** Passed through to the caller's fetch (ports/http.ts); request timeouts (dictionary/wiktionary.ts). */
interface AbortSignal {
  readonly aborted: boolean;
}
declare var AbortSignal: {
  timeout(milliseconds: number): AbortSignal;
};

/** Backend request timeouts (grammar/backend.ts). */
declare class AbortController {
  readonly signal: AbortSignal;
  abort(): void;
}
/** The handle is a number in browsers and an object in Node: only passed back to clearTimeout. */
declare function setTimeout(handler: () => void, timeout?: number): unknown;
declare function clearTimeout(handle: unknown): void;

/** Parsing URLs: trusted sources (chat/prompts.ts), link titles (grammar/rule.ts), backend address (grammar/backend.ts). */
declare class URL {
  constructor(url: string);
  readonly protocol: string;
  readonly host: string;
  readonly hostname: string;
  readonly pathname: string;
  readonly username: string;
  readonly password: string;
}

/** Query strings (dictionary/wiktionary.ts). */
declare class URLSearchParams {
  constructor(init?: Record<string, string>);
  toString(): string;
}

/** Diagnostics only (suggestions/resolve.ts warns about suggestions it cannot place). */
interface Console {
  warn(...data: unknown[]): void;
}
declare var console: Console;
