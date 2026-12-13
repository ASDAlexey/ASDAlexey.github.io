import { describe, expect, it } from 'vitest';
import { hostElement, renderShallow } from 'vitest-auto-spy/angular';

import { DevKitCase } from './dev-kit-case';

describe(DevKitCase, () => {
  it('labels the example as synthetic and presents the mutation check in order', () => {
    const { fixture } = renderShallow(DevKitCase, { keepTemplate: true });
    const article = hostElement(fixture).querySelector('article');
    const headings = [...(article?.querySelectorAll('ol > li > h4') ?? [])];
    const conditions = [...(article?.querySelectorAll('ol > li:first-child code') ?? [])];

    expect(article?.textContent).toContain('Synthetic example');
    expect(headings.map(({ textContent }) => textContent)).toStrictEqual(['Before', 'Check', 'After']);
    expect(conditions.map(({ textContent }) => textContent)).toStrictEqual(['subtotal >= 1000', 'subtotal > 1000']);
  });
});
