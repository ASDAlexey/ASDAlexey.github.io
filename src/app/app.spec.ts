import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { injectSpy, provideAutoSpy } from 'vitest-auto-spy/angular';

import { SeoService } from '@core/services/seo.service';
import { StructuredDataService } from '@core/services/structured-data.service';

import { App } from './app';

describe(App, () => {
  // Constructed rather than rendered: the template holds a `@defer` block, whose async metadata would
  // force TestBed into async compilation for markup this spec never reads.
  it('initialises SEO and structured data once on creation', () => {
    TestBed.configureTestingModule({ providers: [provideAutoSpy(SeoService), provideAutoSpy(StructuredDataService)] });

    TestBed.runInInjectionContext(() => new App());

    expect(injectSpy(SeoService).init).toHaveBeenCalledExactlyOnceWith();
    expect(injectSpy(StructuredDataService).init).toHaveBeenCalledExactlyOnceWith();
  });
});
