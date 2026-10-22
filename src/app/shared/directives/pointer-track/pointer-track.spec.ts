import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp, narrow, spyOnOwnMethod } from 'vitest-auto-spy';
import { createDirectiveHost, queryElement, stable } from 'vitest-auto-spy/angular';
import { type AnimationFrameStub, stubAnimationFrame, stubElementRect } from 'vitest-auto-spy/dom-stubs';

import { PointerTrack } from './pointer-track';
import { POINTER_VARS } from './pointer-track.constant';

const Host = createDirectiveHost({ template: '<div appPointerTrack class="target"></div>', scope: [PointerTrack] });

describe(PointerTrack, () => {
  let fixture: ComponentFixture<unknown>;
  let target: HTMLElement;
  let frames: AnimationFrameStub;

  const create = (): void => {
    fixture = TestBed.createComponent(Host);
    target = queryElement(fixture, '.target');
  };

  const render = async (): Promise<void> => {
    create();
    await stable(fixture);

    stubElementRect(target, { x: 100, y: 50, width: 200, height: 100 });
    frames = stubAnimationFrame({ mode: 'queued' });
  };

  const move = (clientX: number, clientY: number): void => {
    target.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }));
  };

  const leave = (): void => {
    target.dispatchEvent(new PointerEvent('pointerleave'));
  };

  const published = (): Record<keyof typeof POINTER_VARS, string> => ({
    x: target.style.getPropertyValue(POINTER_VARS.x),
    y: target.style.getPropertyValue(POINTER_VARS.y),
    nx: target.style.getPropertyValue(POINTER_VARS.nx),
    ny: target.style.getPropertyValue(POINTER_VARS.ny),
    on: target.style.getPropertyValue(POINTER_VARS.on),
  });

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [Host] });
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: false }));
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('publishes the rounded pixel and normalised position of the pointer on the next frame', async () => {
    await render();
    move(150.4, 74.6);

    expect(target.style.getPropertyValue(POINTER_VARS.on)).toBe('');

    frames.flush();

    expect(published()).toStrictEqual({ x: '50px', y: '25px', nx: '-0.248', ny: '-0.254', on: '1' });
  });

  it('coalesces a burst of moves into one frame that applies the latest position', async () => {
    await render();
    move(150, 75);
    move(300, 150);

    expect(frames.pending).toBe(1);

    frames.flush();

    expect(published().x).toBe('200px');

    move(200, 100);

    expect(frames.pending).toBe(1);
  });

  it('recentres and switches off on leave, keeping the last position for the fade-out', async () => {
    await render();
    move(300, 150);
    frames.flush();
    leave();

    expect(published()).toStrictEqual({ x: '200px', y: '100px', nx: '0', ny: '0', on: '0' });
    expect(frames.cancelAnimationFrame).not.toHaveBeenCalled();
  });

  it('cancels the pending frame on leave and books a fresh one for the next move', async () => {
    await render();
    move(300, 150);
    const booked = frames.lastHandle;
    leave();

    expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(booked);
    expect(frames.pending).toBe(0);

    move(200, 100);

    expect(frames.pending).toBe(1);
  });

  it('ignores a frame already in flight when the pointer left', async () => {
    await render();
    move(300, 150);
    const [inFlight] = narrow.defined(frames.requestAnimationFrame.mock.lastCall);
    leave();
    inFlight(0);

    expect(published()).toStrictEqual({ x: '', y: '', nx: '0', ny: '0', on: '0' });
  });

  it('cancels the pending frame and stops listening once destroyed', async () => {
    await render();
    move(300, 150);
    const booked = frames.lastHandle;
    fixture.destroy();

    expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(booked);

    move(200, 100);
    leave();

    expect(frames.pending).toBe(0);
    expect(published().on).toBe('');
  });

  it('listens to the pointer passively', async () => {
    create();
    const listen = spyOnOwnMethod(target, 'addEventListener');
    await stable(fixture);

    expect(listen.mock.calls.map(([type, , options]) => [type, options])).toStrictEqual([
      ['pointermove', { passive: true }],
      ['pointerleave', { passive: true }],
    ]);
  });

  it('binds nothing under reduced motion', async () => {
    mockValueProp(globalThis, 'matchMedia', (): Pick<MediaQueryList, 'matches'> => ({ matches: true }));
    await render();
    move(300, 150);
    leave();

    expect(frames.pending).toBe(0);
    expect(published().on).toBe('');
  });
});
