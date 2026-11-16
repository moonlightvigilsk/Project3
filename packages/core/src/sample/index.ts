/**
 * Placeholder that proves the workspace wiring (US-20, slice 1): the extension resolves
 * `@project3/core/<subpath>` to this TypeScript source, type-checks and tests it.
 * Removed in slice 2, when the first real module (ports) lands.
 */
export const CORE_PACKAGE_NAME = '@project3/core';

/** Collapses runs of whitespace and trims: a trivial pure function for the wiring test. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
