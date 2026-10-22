import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createMock, mockValueProp } from 'vitest-auto-spy';
import { type ShallowRender, renderShallow, stable } from 'vitest-auto-spy/angular';
import { advanceTimers, setupFakeTimers } from 'vitest-auto-spy/setup';

import { Konami } from './konami';
import { KONAMI_LINE_MS, KONAMI_OUTPUT } from './konami.constant';

const KONAMI_KEYS = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'B', 'A'];

describe(Konami, () => {
  let render: ShallowRender<Konami>;
  let component: Konami;

  const reducedMotion = (reduced: boolean): void => {
    mockValueProp(globalThis, 'matchMedia', () => createMock<MediaQueryList>({ matches: reduced }));
  };

  const press = (...keys: string[]): void => {
    const document = TestBed.inject(DOCUMENT);

    for (const key of keys) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key }));
    }
  };

  setupFakeTimers();

  beforeEach(async () => {
    reducedMotion(false);
    render = renderShallow(Konami);
    component = render.component;
    await stable(render.fixture);
  });

  it('stays shut on a sequence with the last key wrong', () => {
    press(...KONAMI_KEYS.slice(0, -1), 'x');

    expect(component.open).toHaveSignalValue(false);
  });

  it('types the output out one line per tick and then stops the printer', async () => {
    press(...KONAMI_KEYS);
    await advanceTimers(KONAMI_LINE_MS * 2);

    expect(component.lines).toHaveSignalValue(KONAMI_OUTPUT.slice(0, 2));

    await advanceTimers(KONAMI_LINE_MS * (KONAMI_OUTPUT.length - 2));

    expect(component.lines).toHaveSignalValue(KONAMI_OUTPUT);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('prints everything at once under reduced motion', () => {
    reducedMotion(true);
    press(...KONAMI_KEYS);

    expect(component.lines).toHaveSignalValue(KONAMI_OUTPUT);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('opens on the sequence typed after stray keys and then ignores every key but Escape', () => {
    press('x', 'ArrowUp', ...KONAMI_KEYS, 'a');

    expect(component.open).toHaveSignalValue(true);

    press('Escape');

    expect(component.open).toHaveSignalValue(false);
  });

  it('stops the printer when closed mid-output and can be summoned again', async () => {
    press(...KONAMI_KEYS);
    await advanceTimers(KONAMI_LINE_MS);
    component.close();

    expect(vi.getTimerCount()).toBe(0);

    press(...KONAMI_KEYS);

    expect(component.open).toHaveSignalValue(true);
    expect(component.lines).toHaveSignalValue([]);
  });

  it('stops listening and printing once destroyed', async () => {
    press(...KONAMI_KEYS);
    await advanceTimers(KONAMI_LINE_MS);
    render.fixture.destroy();

    expect(vi.getTimerCount()).toBe(0);

    press('Escape');

    expect(component.open).toHaveSignalValue(true);
  });
});
