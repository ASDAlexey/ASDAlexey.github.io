import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { CREDENTIALS } from '@shared/data/portfolio.data';

import { About } from './about';

describe(About, () => {
  it('exposes the credentials to the template', () => {
    expect(renderShallow(About).component.credentials).toBe(CREDENTIALS);
  });
});
