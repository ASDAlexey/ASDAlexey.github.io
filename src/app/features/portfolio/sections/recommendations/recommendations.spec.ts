import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { PROFILE, TESTIMONIALS } from '@shared/data/portfolio.data';

import { Recommendations } from './recommendations';

describe(Recommendations, () => {
  it('exposes the testimonials and the LinkedIn recommendations link to the template', () => {
    const { component } = renderShallow(Recommendations);

    expect({ testimonials: component.testimonials, recommendationsUrl: component.recommendationsUrl }).toStrictEqual({
      testimonials: TESTIMONIALS,
      recommendationsUrl: PROFILE.linkedinRecommendations,
    });
  });
});
