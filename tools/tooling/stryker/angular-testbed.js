// Angular packages ship partially compiled and there is no builder linker here, so they are linked at runtime.
import '@angular/compiler';
import { ɵgetDOM as getDOM } from '@angular/common';
import { provideZoneChangeDetection, ɵɵdefineInjector, ɵɵdefineNgModule } from '@angular/core';
import { TestComponentRenderer, getTestBed, ɵgetCleanupHook as getCleanupHook } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach } from 'vitest';

import { STRYKER_LOCALIZE_ENV, STRYKER_PROVIDERS_ENV, STRYKER_ZONE_ENV } from './env.js';

// Stryker runs Vitest without @angular/build:unit-test, so this repeats the TestBed init the builder generates.
// Through a variable: Vite resolves a literal import() up front, and a zoneless app has no zone.js to find.
const optional = (specifier) => import(/* @vite-ignore */ specifier);

if (process.env[STRYKER_LOCALIZE_ENV] === 'true') await optional('@angular/localize/init');
if (process.env[STRYKER_ZONE_ENV] === 'true') await optional('zone.js/testing');

const providersFile = process.env[STRYKER_PROVIDERS_ENV];
const { default: providers = [] } = providersFile ? await optional(providersFile) : {};

beforeEach(getCleanupHook(false));
afterEach(getCleanupHook(true));

// Looks the document up on every call, as the builder's renderer does: a spec may replace DOCUMENT with a double.
class DynamicDOMTestComponentRenderer extends TestComponentRenderer {
  insertRootElement(rootElId, tagName = 'div') {
    this.removeAllRootElements();

    const doc = getDOM().getDefaultDocument();
    const rootElement = doc.createElement(tagName);

    rootElement.setAttribute('id', rootElId);
    doc.body.appendChild(rootElement);
  }

  removeAllRootElements() {
    const doc = getDOM().getDefaultDocument();

    doc.querySelectorAll('[id^=root]').forEach((element) => getDOM().remove(element));
  }
}

class TestModule {
  static ɵmod = ɵɵdefineNgModule({ type: TestModule });
  static ɵinj = ɵɵdefineInjector({
    providers: [
      ...(typeof Zone === 'undefined' ? [] : [provideZoneChangeDetection()]),
      ...providers,
      { provide: TestComponentRenderer, useClass: DynamicDOMTestComponentRenderer },
    ],
  });
}

const TESTBED_SETUP = Symbol.for('@angular/cli/testbed-setup');

if (!globalThis[TESTBED_SETUP]) {
  globalThis[TESTBED_SETUP] = true;
  getTestBed().initTestEnvironment([BrowserTestingModule, TestModule], platformBrowserTesting(), {
    errorOnUnknownElements: true,
    errorOnUnknownProperties: true,
  });
}
