import { describe, expect, it } from 'vitest';
import { renderShallow } from 'vitest-auto-spy/angular';

import { PROFILE, SOCIALS } from '@shared/data/portfolio.data';

import { Footer } from './footer';

describe(Footer, () => {
  it('exposes the profile and the social links from the portfolio data', () => {
    const { component } = renderShallow(Footer);

    expect(component.profile).toBe(PROFILE);
    expect(component.socials).toBe(SOCIALS);
  });
});
