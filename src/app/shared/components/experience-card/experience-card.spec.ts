import { describe, expect, it } from 'vitest';
import { renderShallow, setInputs } from 'vitest-auto-spy/angular';

import { type Experience } from '@core/models/portfolio.interface';

import { ExperienceCard } from './experience-card';

const BASE: Experience = {
  role: 'Senior Frontend Engineer',
  company: null,
  location: 'Remote',
  period: '2023 — Present',
  description: 'Architecting a large Angular product.',
  tags: ['Angular', 'NgRx'],
};

describe(ExperienceCard, () => {
  it('joins the company to the role in the title only when there is one', async () => {
    const { fixture, component } = renderShallow(ExperienceCard, { inputs: { experience: { ...BASE, company: 'The 5th Kind' } } });

    expect(component.title).toHaveSignalValue('Senior Frontend Engineer · The 5th Kind');

    await setInputs(fixture, { experience: BASE });

    expect(component.title).toHaveSignalValue('Senior Frontend Engineer');
  });
});
