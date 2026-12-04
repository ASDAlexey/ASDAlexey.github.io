import { DOCUMENT } from '@angular/common';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { createDocumentDouble } from 'vitest-auto-spy/angular/doubles';

import { PROFILE } from '@shared/data/portfolio.data';

import { StructuredDataService } from './structured-data.service';

// A detached document per test: the service appends a <script> to <head>, which on the shared document
// would leak into every later spec of the worker.
const initStructuredData = (localeId: string, runs = 1): Document => {
  const doc = createDocumentDouble().implementation.createHTMLDocument('');

  TestBed.configureTestingModule({
    providers: [
      { provide: DOCUMENT, useValue: doc },
      { provide: LOCALE_ID, useValue: localeId },
    ],
  });

  const service = TestBed.inject(StructuredDataService);

  for (let run = 0; run < runs; run++) {
    service.init();
  }

  return doc;
};

const graphOf = (doc: Document): unknown => JSON.parse(doc.getElementById('ld-json')?.textContent ?? 'null');

describe(StructuredDataService, () => {
  it('writes the graph into a single JSON-LD script in the head, however often it runs', () => {
    const scripts = [...initStructuredData('en', 2).head.querySelectorAll('script')];

    expect(scripts.map(({ id, type }) => ({ id, type }))).toStrictEqual([{ id: 'ld-json', type: 'application/ld+json' }]);
  });

  it('links the website and profile page of the locale to one person', () => {
    const url = 'https://asdalexey.github.io/ru/';
    const person = { '@id': `${url}#person` };

    expect(graphOf(initStructuredData('ru'))).toMatchObject({
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Person', ...person, url },
        { '@type': 'WebSite', '@id': `${url}#website`, name: PROFILE.name, url, inLanguage: 'ru', author: person, publisher: person },
        { '@type': 'ProfilePage', url, inLanguage: 'ru', isPartOf: { '@id': `${url}#website` }, about: person, mainEntity: person },
      ],
    });
  });

  it('describes the person under every name spelling, with a portrait first and the social profiles', () => {
    const url = 'https://asdalexey.github.io/en/';

    expect(graphOf(initStructuredData('en'))).toMatchObject({
      '@graph': [
        {
          name: PROFILE.name,
          alternateName: ['Alexey Popov', 'Алексей Попов', PROFILE.handle],
          image: [`${url}portrait.webp`, 'https://asdalexey.github.io/og-image.png'],
          email: `mailto:${PROFILE.email}`,
          sameAs: [PROFILE.github, PROFILE.linkedin, PROFILE.habr, PROFILE.telegram, PROFILE.max, PROFILE.tenchat],
        },
        {},
        {},
      ],
    });
  });

  it('describes the occupation, origin and education of the person', () => {
    const jobTitle = 'Tech Lead / Senior Angular Developer';
    const address = { '@type': 'PostalAddress', addressLocality: 'Taganrog', addressCountry: 'RU' };
    const description: unknown = expect.stringContaining('Tech Lead and Senior Angular Developer with 14+ years');
    const skills: unknown = expect.stringContaining('Angular, TypeScript');

    expect(graphOf(initStructuredData('en'))).toMatchObject({
      '@graph': [
        {
          jobTitle,
          description,
          hasOccupation: { '@type': 'Occupation', name: jobTitle, skills },
          nationality: { '@type': 'Country', name: 'Russia' },
          alumniOf: { '@type': 'CollegeOrUniversity', name: 'Taganrog State Pedagogical Institute (A. P. Chekhov)', address },
          address,
        },
        {},
        {},
      ],
    });
  });
});
