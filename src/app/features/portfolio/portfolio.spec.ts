import { describe, expect, it } from 'vitest';

import { Portfolio } from './portfolio';

describe(Portfolio, () => {
  // Constructed rather than rendered: the class is an empty shell, and its `@defer` block ships async
  // metadata that would force TestBed into async compilation for markup this spec never reads.
  it('constructs the page shell', () => {
    expect(new Portfolio()).toBeInstanceOf(Portfolio);
  });
});
