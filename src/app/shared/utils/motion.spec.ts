import { describe, expect, it } from 'vitest';
import { mockValueProp } from 'vitest-auto-spy';

import { prefersReducedMotion, supportsHover } from './motion';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

const mediaMatching =
  (matched: string) =>
  (query: string): Pick<MediaQueryList, 'matches'> => ({ matches: query === matched });

describe('motion', () => {
  describe(prefersReducedMotion, () => {
    it.each([
      { environment: 'the visitor asked for reduced motion', matchMedia: mediaMatching(REDUCED_MOTION_QUERY), expected: true },
      { environment: 'matchMedia does not exist (SSR)', matchMedia: undefined, expected: false },
    ])('returns $expected when $environment', ({ matchMedia, expected }) => {
      mockValueProp(globalThis, 'matchMedia', matchMedia);

      expect(prefersReducedMotion()).toBe(expected);
    });
  });

  describe(supportsHover, () => {
    it.each([
      { environment: 'a mouse or trackpad is present', matchMedia: mediaMatching(FINE_POINTER_QUERY), expected: true },
      { environment: 'matchMedia does not exist (SSR)', matchMedia: undefined, expected: false },
    ])('returns $expected when $environment', ({ matchMedia, expected }) => {
      mockValueProp(globalThis, 'matchMedia', matchMedia);

      expect(supportsHover()).toBe(expected);
    });
  });
});
