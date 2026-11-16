import type { HttpFetch } from '@project3/core/ports';

/** The browser's fetch as the core `HttpFetch` port (US-20). */
export const browserFetch: HttpFetch = (url, init) => fetch(url, init);
