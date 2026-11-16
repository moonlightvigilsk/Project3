import { describe, expect, it } from 'vitest';
import { collapseWhitespace, CORE_PACKAGE_NAME } from '../index';

describe('core workspace wiring', () => {
  it('runs core tests in node', () => {
    expect(CORE_PACKAGE_NAME).toBe('@project3/core');
    expect('document' in globalThis).toBe(false);
  });

  it('collapses whitespace', () => {
    expect(collapseWhitespace('  Nous   allons\n visiter  ')).toBe('Nous allons visiter');
  });
});
