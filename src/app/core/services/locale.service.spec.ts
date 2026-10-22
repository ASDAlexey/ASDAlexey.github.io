import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { LocaleService } from './locale.service';

const createService = (localeId: string): LocaleService => {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: localeId }] });

  return TestBed.inject(LocaleService);
};

describe(LocaleService, () => {
  it.each([
    { localeId: 'en-US', current: 'en', alternate: 'ru', alternateOption: { code: 'ru', label: 'RU', href: '/ru/' } },
    { localeId: 'ru-RU', current: 'ru', alternate: 'en', alternateOption: { code: 'en', label: 'EN', href: '/en/' } },
  ])('resolves $current as the current locale for $localeId', ({ localeId, current, alternate, alternateOption }) => {
    const service = createService(localeId);

    expect({ current: service.current, alternate: service.alternate, alternateOption: service.alternateOption }).toStrictEqual({
      current,
      alternate,
      alternateOption,
    });
  });

  it('builds the absolute URL of a locale home page', () => {
    expect(createService('en').localeUrl('ru')).toBe('https://asdalexey.github.io/ru/');
  });
});
