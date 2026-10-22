import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp } from 'vitest-auto-spy';
import { createDirectiveHost, queryElement, stable } from 'vitest-auto-spy/angular';
import { type ObserverStub, intersectionEntry, stubIntersectionObserver } from 'vitest-auto-spy/dom-stubs';

import { ScrollReveal } from './scroll-reveal';
import { REVEAL_OBSERVER_OPTIONS } from './scroll-reveal.constant';

const Host = createDirectiveHost({
  template: `
    <div appScrollReveal class="bare"></div>
    <div class="directed" [appScrollReveal]="'left'"></div>
  `,
  scope: [ScrollReveal],
});

describe(ScrollReveal, () => {
  let fixture: ComponentFixture<unknown>;
  let observers: ObserverStub<IntersectionObserverEntry, Element>;
  let bare: HTMLElement;

  const render = async (): Promise<void> => {
    fixture = TestBed.createComponent(Host);
    await stable(fixture);

    bare = queryElement(fixture, '.bare');
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    observers = stubIntersectionObserver();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('hides the host behind the reveal class, rising from below unless a direction is given, and observes it with the reveal options', async () => {
    await render();

    expect(bare.classList).toContain('reveal');
    expect(bare.dataset['reveal']).toBe('up');
    expect(queryElement(fixture, '.directed').dataset['reveal']).toBe('left');
    expect(observers.instances.map(({ targets, options }) => ({ targets, options }))).toStrictEqual([
      { targets: [bare], options: REVEAL_OBSERVER_OPTIONS },
      { targets: [queryElement(fixture, '.directed')], options: REVEAL_OBSERVER_OPTIONS },
    ]);
  });

  it('shows the host as it enters view and hides it again as it leaves', async () => {
    await render();
    const [observer] = observers.instances;

    observer.emit([intersectionEntry(bare, true)]);

    expect(bare.classList).toContain('is-visible');

    observer.emit([intersectionEntry(bare, false)]);

    expect(bare.classList).not.toContain('is-visible');
  });

  it('observes nothing where IntersectionObserver does not exist (SSR)', async () => {
    mockValueProp(globalThis, 'IntersectionObserver', undefined);
    await render();

    expect(observers.instances).toHaveLength(0);
    expect(bare.classList).not.toContain('is-visible');
  });
});
