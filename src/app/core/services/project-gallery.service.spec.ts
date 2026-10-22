import { LOCALE_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { PROJECT_GALLERIES } from '@shared/data/project-gallery.generated';

import { ProjectGalleryService } from './project-gallery.service';

const createService = (localeId: string): ProjectGalleryService => {
  TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: localeId }] });

  return TestBed.inject(ProjectGalleryService);
};

describe(ProjectGalleryService, () => {
  const [key] = Object.keys(PROJECT_GALLERIES);

  it.each(['en', 'ru'] as const)('returns the %s slides of a known project', (locale) => {
    expect(createService(locale).slides(key)).toBe(PROJECT_GALLERIES[key][locale]);
  });

  it('returns no slides for an unknown project', () => {
    expect(createService('ru').slides('no-such-project')).toStrictEqual([]);
  });
});
