import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp } from 'vitest-auto-spy';
import { createDirectiveHost, queryElement, stable } from 'vitest-auto-spy/angular';
import { type ObserverStub, intersectionEntry, stubIntersectionObserver } from 'vitest-auto-spy/dom-stubs';

import { WordReveal } from './word-reveal';
import { SPOKEN_CLASS, WORD_CLASS, WORD_MAX_DELAY_S, WORD_OBSERVER_OPTIONS, WORD_STEP_S } from './word-reveal.constant';

const QUOTE = 'A great developer and team player';

const Host = createDirectiveHost({
  template: '<blockquote appWordReveal class="target">{{ quote }}</blockquote>',
  scope: [WordReveal],
  props: { quote: QUOTE },
});

describe(WordReveal, () => {
  let fixture: ComponentFixture<{ quote: string }>;
  let observers: ObserverStub<IntersectionObserverEntry, Element>;
  let target: HTMLElement;

  const render = async (quote = QUOTE): Promise<void> => {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.quote = quote;
    await stable(fixture);

    target = queryElement(fixture, '.target');
  };

  const words = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>(`.${WORD_CLASS}`)];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: false }));
    observers = stubIntersectionObserver();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('wraps each word in its own span with one real space between them, dropping the whitespace around the text', async () => {
    await render(' A  great\n\tdeveloper ');

    expect(words().map((word) => word.textContent)).toStrictEqual(['A', 'great', 'developer']);
    expect(target.textContent).toBe('A great developer');
  });

  it('staggers the words by one step each, capped so the tail of a long quote does not trail off', async () => {
    await render(Array.from({ length: 80 }, (_, index) => `w${index.toString()}`).join(' '));

    expect(
      words()
        .slice(0, 3)
        .map((word) => word.style.transitionDelay),
    ).toStrictEqual(['0s', `${WORD_STEP_S.toString()}s`, `${(2 * WORD_STEP_S).toString()}s`]);
    expect(words().at(-1)?.style.transitionDelay).toBe(`${WORD_MAX_DELAY_S.toString()}s`);
  });

  it('observes the host with the cascade options', async () => {
    await render();

    expect(observers.last.targets).toStrictEqual([target]);
    expect(observers.last.options).toStrictEqual(WORD_OBSERVER_OPTIONS);
  });

  it('plays as the quote enters view and rewinds as it leaves', async () => {
    await render();

    expect(target.classList).not.toContain(SPOKEN_CLASS);

    observers.last.emit([intersectionEntry(target, true)]);

    expect(target.classList).toContain(SPOKEN_CLASS);

    observers.last.emit([intersectionEntry(target, false)]);

    expect(target.classList).not.toContain(SPOKEN_CLASS);
  });

  it('disconnects when destroyed', async () => {
    await render();
    fixture.destroy();

    expect(observers.last.disconnected).toBe(true);
  });

  it('leaves a blank host untouched and never observes it', async () => {
    await render('   ');

    expect(words()).toHaveLength(0);
    expect(target.textContent).toBe('   ');
    expect(observers.instances).toHaveLength(0);
  });

  it('keeps the text as one node under reduced motion', async () => {
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: true }));
    await render();

    expect(words()).toHaveLength(0);
    expect(observers.instances).toHaveLength(0);
  });

  it('keeps the text as one node where IntersectionObserver does not exist (SSR)', async () => {
    mockValueProp(globalThis, 'IntersectionObserver', undefined);
    await render();

    expect(words()).toHaveLength(0);
    expect(target.textContent).toBe(QUOTE);
  });
});
