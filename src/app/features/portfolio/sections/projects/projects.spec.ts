import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { PROJECTS } from '@shared/data/portfolio.data';

import { Projects } from './projects';

describe(Projects, () => {
  it('exposes the projects to the template', () => {
    expect(renderShallow(Projects).component.projects).toBe(PROJECTS);
  });
});
