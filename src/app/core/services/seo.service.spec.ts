import { DOCUMENT } from '@angular/common';
import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { createDocumentDouble } from 'vitest-auto-spy/angular/doubles';

import { PROFILE } from '@shared/data/portfolio.data';

import { SeoService } from './seo.service';

const TITLE = 'Alexey Popov — Tech Lead / Senior Angular Developer';
const OG_IMAGE = 'https://asdalexey.github.io/og-image.png';
const EN_URL = 'https://asdalexey.github.io/en/';
const RU_URL = 'https://asdalexey.github.io/ru/';

interface HeadLink {
  rel: string | null;
  hreflang: string | null;
  href: string | null;
}

// A detached document per test: the service writes <html lang> and <head> tags, which on the shared
// document would leak into every later spec of the worker.
const initSeo = (localeId: string, runs = 1): Document => {
  const doc = createDocumentDouble().implementation.createHTMLDocument('');

  TestBed.configureTestingModule({
    providers: [
      { provide: DOCUMENT, useValue: doc },
      { provide: LOCALE_ID, useValue: localeId },
    ],
  });

  const service = TestBed.inject(SeoService);

  for (let run = 0; run < runs; run++) {
    service.init();
  }

  return doc;
};

const metaTags = (doc: Document): Record<string, string | null> =>
  Object.fromEntries(
    [...doc.head.querySelectorAll('meta')].map((meta): [string, string | null] => [
      meta.getAttribute('name') ?? meta.getAttribute('property') ?? '',
      meta.getAttribute('content'),
    ]),
  );

const headLinks = (doc: Document): HeadLink[] =>
  [...doc.head.querySelectorAll('link')].map((link) => ({
    rel: link.getAttribute('rel'),
    hreflang: link.getAttribute('hreflang'),
    href: link.getAttribute('href'),
  }));

describe(SeoService, () => {
  it('sets the page title and the name-keyed meta tags', () => {
    const tags = metaTags(initSeo('en'));
    const description = tags['description'];

    expect(TestBed.inject(Title).getTitle()).toBe(TITLE);
    expect(description).toContain('Tech Lead / Senior Angular Developer. 14+ years of commercial experience');
    expect({
      author: tags['author'],
      card: tags['twitter:card'],
      title: tags['twitter:title'],
      description: tags['twitter:description'],
      image: tags['twitter:image'],
      imageAlt: tags['twitter:image:alt'],
    }).toStrictEqual({ author: PROFILE.name, card: 'summary_large_image', title: TITLE, description, image: OG_IMAGE, imageAlt: TITLE });
  });

  it('sets the Open Graph meta tags', () => {
    const tags = metaTags(initSeo('en'));

    expect({
      type: tags['og:type'],
      siteName: tags['og:site_name'],
      title: tags['og:title'],
      description: tags['og:description'],
      image: tags['og:image'],
      imageWidth: tags['og:image:width'],
      imageHeight: tags['og:image:height'],
      imageAlt: tags['og:image:alt'],
    }).toStrictEqual({
      type: 'website',
      siteName: PROFILE.name,
      title: TITLE,
      description: tags['description'],
      image: OG_IMAGE,
      imageWidth: '1200',
      imageHeight: '630',
      imageAlt: TITLE,
    });
  });

  it.each([
    { localeId: 'en', url: EN_URL, ogLocale: 'en_US', ogAlternate: 'ru_RU' },
    { localeId: 'ru', url: RU_URL, ogLocale: 'ru_RU', ogAlternate: 'en_US' },
  ])('targets the $localeId locale', ({ localeId, url, ogLocale, ogAlternate }) => {
    const doc = initSeo(localeId);
    const tags = metaTags(doc);
    const description: unknown = expect.stringContaining('14+ years');

    expect(doc.documentElement.lang).toBe(localeId);
    expect({
      title: TestBed.inject(Title).getTitle(),
      description: tags['description'],
      url: tags['og:url'],
      locale: tags['og:locale'],
      alternate: tags['og:locale:alternate'],
    }).toStrictEqual({ title: TITLE, description, url, locale: ogLocale, alternate: ogAlternate });
    expect(headLinks(doc)[0]).toStrictEqual({ rel: 'canonical', hreflang: null, href: url });
  });

  it('writes the canonical link and reciprocal hreflang alternates once, however often it runs', () => {
    expect(headLinks(initSeo('ru', 2))).toStrictEqual([
      { rel: 'canonical', hreflang: null, href: RU_URL },
      { rel: 'alternate', hreflang: 'en', href: EN_URL },
      { rel: 'alternate', hreflang: 'ru', href: RU_URL },
      { rel: 'alternate', hreflang: 'x-default', href: EN_URL },
    ]);
  });
});
