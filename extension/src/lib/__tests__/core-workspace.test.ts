import { describe, expect, it } from 'vitest';
import { collapseWhitespace, CORE_PACKAGE_NAME } from '@project3/core/sample';

// US-20 slice 1: the extension resolves @project3/core subpaths to their TypeScript source.
// Removed with the sample module in slice 2.
describe('@project3/core from the extension', () => {
  it('imports a core subpath', () => {
    expect(CORE_PACKAGE_NAME).toBe('@project3/core');
    expect(collapseWhitespace(' a  b ')).toBe('a b');
  });
});
