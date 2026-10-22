import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp, narrow } from 'vitest-auto-spy';
import { createDirectiveHost, queryElement, stable } from 'vitest-auto-spy/angular';

import { LetterReveal } from './letter-reveal';
import { LETTER_CLASS, LETTER_LEAD_S, LETTER_STEP_S, LETTER_WORD_CLASS } from './letter-reveal.constant';

const TEXT = 'Alexey Popov';

const Host = createDirectiveHost({
  template: '<h1 appLetterReveal class="target">{{ text }}</h1>',
  scope: [LetterReveal],
  props: { text: TEXT },
});

// The space costs a beat of its own, so the second word starts one step later than its index says.
const BEATS = [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11];

describe(LetterReveal, () => {
  let fixture: ComponentFixture<{ text: string }>;
  let target: HTMLElement;

  const render = async (text = TEXT): Promise<void> => {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.text = text;
    await stable(fixture);

    target = queryElement(fixture, '.target');
  };

  const letters = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>(`.${LETTER_CLASS}`)];

  const landLastLetter = (): void => {
    narrow.defined(letters().at(-1)).dispatchEvent(new Event('animationend'));
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: false }));
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('spells the text out in letters grouped into unbreakable words, dropping the whitespace around and between them', async () => {
    await render(' Alexey \n\t Popov ');

    expect([...target.querySelectorAll(`.${LETTER_WORD_CLASS}`)].map((word) => word.textContent)).toStrictEqual(['Alexey', 'Popov']);
    expect(letters().map((letter) => letter.textContent)).toStrictEqual(['A', 'l', 'e', 'x', 'e', 'y', 'P', 'o', 'p', 'o', 'v']);
    expect(target.textContent).toBe(TEXT);
    expect(target.getAttribute('aria-label')).toBe('Alexey \n\t Popov');
  });

  it('delays each letter by one step per beat after the lead', async () => {
    await render();

    expect(letters().map((letter) => letter.style.animationDelay)).toStrictEqual(
      BEATS.map((beat) => `${(LETTER_LEAD_S + beat * LETTER_STEP_S).toFixed(3)}s`),
    );
  });

  it('gives the host its plain text node back once the last letter lands', async () => {
    await render();
    landLastLetter();

    expect(target.childNodes).toHaveLength(1);
    expect(target.textContent).toBe(TEXT);
    expect(target.hasAttribute('aria-label')).toBe(false);
  });

  it('stops waiting for the last letter once destroyed', async () => {
    await render();
    const spelled = letters().length;
    fixture.destroy();
    landLastLetter();

    expect(letters()).toHaveLength(spelled);
    expect(target.getAttribute('aria-label')).toBe(TEXT);
  });

  it('leaves the text alone under reduced motion', async () => {
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: true }));
    await render();

    expect(letters()).toHaveLength(0);
    expect(target.hasAttribute('aria-label')).toBe(false);
  });

  it('leaves a blank host alone', async () => {
    await render('   ');

    expect(letters()).toHaveLength(0);
    expect(target.hasAttribute('aria-label')).toBe(false);
  });
});
