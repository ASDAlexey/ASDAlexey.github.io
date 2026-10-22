import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { PLATFORMS, PROFILE, STATS } from '@shared/data/portfolio.data';

import { Hero } from './hero';

describe(Hero, () => {
  it('exposes the profile, platforms and stats to the template', () => {
    const { component } = renderShallow(Hero);

    expect({ profile: component.profile, platforms: component.platforms, stats: component.stats }).toStrictEqual({
      profile: PROFILE,
      platforms: PLATFORMS,
      stats: STATS,
    });
  });
});
