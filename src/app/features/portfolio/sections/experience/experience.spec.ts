import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { EXPERIENCES } from '@shared/data/portfolio.data';

import { Experience } from './experience';

describe(Experience, () => {
  it('exposes the experience entries to the template', () => {
    expect(renderShallow(Experience).component.experiences).toBe(EXPERIENCES);
  });
});
