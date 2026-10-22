import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp, narrow, spyOnOwnMethod } from 'vitest-auto-spy';
import { createDirectiveHost, queryElement, stable } from 'vitest-auto-spy/angular';
import { type AnimationFrameStub, type ElementRectRestore, stubAnimationFrame, stubElementRect } from 'vitest-auto-spy/dom-stubs';

import { LetterHover } from './letter-hover';
import { HOVER_LETTER_CLASS, HOVER_NEAR_VAR, HOVER_REACH_PX } from './letter-hover.constant';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const FINE_POINTER_QUERY = '(hover: hover) and (pointer: fine)';
const AT_REST = ['', '', '', ''];

const Host = createDirectiveHost({
  template: '<span appLetterHover class="target">{{ text }}</span>',
  scope: [LetterHover],
  props: { text: 'ab c' },
});

const mediaMatching =
  (...matched: string[]) =>
  (query: string): Pick<MediaQueryList, 'matches'> => ({ matches: matched.includes(query) });

describe(LetterHover, () => {
  let fixture: ComponentFixture<{ text: string }>;
  let target: HTMLElement;
  let frames: AnimationFrameStub;

  const create = (text = 'ab c'): void => {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.text = text;
    target = queryElement(fixture, '.target');
  };

  const render = async (text?: string): Promise<void> => {
    create(text);
    await stable(fixture);

    frames = stubAnimationFrame({ mode: 'queued' });
  };

  const chars = (): HTMLElement[] => [...target.querySelectorAll<HTMLElement>(`.${HOVER_LETTER_CLASS}`)];

  const nearness = (): string[] => chars().map((char) => char.style.getPropertyValue(HOVER_NEAR_VAR));

  // One 10px glyph every 10px from the left edge, so the centres sit at 5, 15, 25 and 35.
  const layOut = (): ElementRectRestore[] => chars().map((char, index) => stubElementRect(char, { x: index * 10, width: 10, height: 16 }));

  const enter = (): void => {
    target.dispatchEvent(new PointerEvent('pointerenter'));
  };

  const move = (clientX: number): void => {
    target.dispatchEvent(new PointerEvent('pointermove', { clientX }));
  };

  const leave = (): void => {
    target.dispatchEvent(new PointerEvent('pointerleave'));
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    mockValueProp(globalThis, 'matchMedia', mediaMatching(FINE_POINTER_QUERY));
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('splits the text into one span per character and labels the host with the whole text', async () => {
    await render();

    expect(chars().map((char) => char.textContent)).toStrictEqual(['a', 'b', ' ', 'c']);
    expect(target.getAttribute('aria-label')).toBe('ab c');
    expect(nearness()).toStrictEqual(AT_REST);
  });

  it('coalesces a burst of moves into one frame that applies the latest position, falling off with distance', async () => {
    await render();
    layOut();
    enter();
    move(5);
    move(25);

    expect(frames.pending).toBe(1);
    expect(nearness()).toStrictEqual(AT_REST);

    frames.flush();

    expect(nearness()).toStrictEqual(['0.565', '0.783', '1.000', '0.783']);

    move(5);

    expect(frames.pending).toBe(1);

    move(35 + HOVER_REACH_PX);
    frames.flush();

    expect(nearness()).toStrictEqual(['0.000', '0.000', '0.000', '0.000']);
  });

  it('settles every glyph on leave without cancelling a frame that already ran', async () => {
    await render();
    layOut();
    enter();
    move(5);
    frames.flush();
    leave();

    expect(nearness()).toStrictEqual(AT_REST);
    expect(frames.cancelAnimationFrame).not.toHaveBeenCalled();
  });

  it('cancels the pending frame on leave and books a fresh one for the next move', async () => {
    await render();
    enter();
    move(5);
    const booked = frames.lastHandle;
    leave();

    expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(booked);
    expect(frames.pending).toBe(0);

    move(5);

    expect(frames.pending).toBe(1);
  });

  it('ignores a frame already in flight when the pointer left', async () => {
    await render();
    layOut();
    enter();
    move(5);
    const [inFlight] = narrow.defined(frames.requestAnimationFrame.mock.lastCall);
    leave();
    inFlight(0);

    expect(nearness()).toStrictEqual(AT_REST);
  });

  it('cancels the pending frame and stops listening once destroyed', async () => {
    await render();
    enter();
    move(5);
    const booked = frames.lastHandle;
    fixture.destroy();

    expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(booked);

    move(5);

    expect(frames.pending).toBe(0);
  });

  it('neither measures nor settles the glyphs once destroyed', async () => {
    await render();
    layOut();
    enter();
    move(5);
    frames.flush();
    const [firstGlyph] = layOut();
    fixture.destroy();
    enter();
    leave();

    expect(firstGlyph.getBoundingClientRect).not.toHaveBeenCalled();
    expect(nearness()).toStrictEqual(['1.000', '0.783', '0.565', '0.348']);
  });

  it('listens to the pointer passively', async () => {
    create();
    const listen = spyOnOwnMethod(target, 'addEventListener');
    await stable(fixture);

    expect(listen.mock.calls.map(([type, , options]) => [type, options])).toStrictEqual([
      ['pointerenter', { passive: true }],
      ['pointermove', { passive: true }],
      ['pointerleave', { passive: true }],
    ]);
  });

  it.each([
    { environment: 'under reduced motion', matched: [FINE_POINTER_QUERY, REDUCED_MOTION_QUERY] },
    { environment: 'without a fine pointer', matched: [] },
  ])('leaves the text as it was $environment', async ({ matched }) => {
    mockValueProp(globalThis, 'matchMedia', mediaMatching(...matched));
    await render();
    move(5);

    expect(chars()).toHaveLength(0);
    expect(target.getAttribute('aria-label')).toBeNull();
    expect(target.textContent).toBe('ab c');
    expect(frames.pending).toBe(0);
  });

  it('leaves a blank host unlabelled and unsplit', async () => {
    await render('   ');

    expect(chars()).toHaveLength(0);
    expect(target.getAttribute('aria-label')).toBeNull();
  });
});
