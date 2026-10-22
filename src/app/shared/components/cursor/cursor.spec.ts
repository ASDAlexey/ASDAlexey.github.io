import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, mockValueProp, spyOnOwnMethod } from 'vitest-auto-spy';
import { type ShallowRender, hostElement, renderShallow, stable } from 'vitest-auto-spy/angular';
import { type AnimationFrameStub, stubAnimationFrame } from 'vitest-auto-spy/dom-stubs';

import { Cursor } from './cursor';
import { CURSOR_DOTS, CURSOR_ON_CLASS } from './cursor.constant';

interface Media {
  hover: boolean;
  reduced: boolean;
}

const FINE_POINTER: Media = { hover: true, reduced: false };

describe(Cursor, () => {
  let render: ShallowRender<Cursor>;
  let frames: AnimationFrameStub;

  const setMedia = ({ hover, reduced }: Media): void => {
    mockValueProp(globalThis, 'matchMedia', (query: string) =>
      createMock<MediaQueryList>({ matches: query.includes('hover') ? hover : reduced }),
    );
  };

  const create = async (media: Media, beforeBind?: () => void): Promise<void> => {
    setMedia(media);
    render = renderShallow(Cursor, { detectChanges: false });

    const host = hostElement(render.fixture);

    host.append(
      ...Array.from({ length: CURSOR_DOTS }, () =>
        Object.assign(TestBed.inject(DOCUMENT).createElement('span'), { className: 'cursor__dot' }),
      ),
    );
    beforeBind?.();
    await stable(render.fixture);
    frames = stubAnimationFrame({ mode: 'queued' });
  };

  const move = (clientX: number, clientY: number): void => {
    TestBed.inject(DOCUMENT).documentElement.dispatchEvent(new PointerEvent('pointermove', { clientX, clientY }));
  };

  const leave = (): void => {
    TestBed.inject(DOCUMENT).documentElement.dispatchEvent(new PointerEvent('pointerleave'));
  };

  const trail = (): string[] =>
    [...hostElement(render.fixture).querySelectorAll<HTMLElement>('.cursor__dot')].map((dot) => dot.style.getPropertyValue('translate'));

  const isOn = (): boolean => hostElement(render.fixture).classList.contains(CURSOR_ON_CLASS);

  describe('on a mouse without reduced motion', () => {
    beforeEach(async () => {
      await create(FINE_POINTER);
    });

    it('eases each circle towards the one ahead of it', () => {
      move(400, 300);
      frames.flush();
      move(500, 400);
      frames.flush();

      expect(trail()).toStrictEqual([
        '434.0px 334.0px',
        '411.6px 311.6px',
        '403.9px 303.9px',
        '401.3px 301.3px',
        '400.5px 300.5px',
        '400.2px 300.2px',
        '400.1px 300.1px',
      ]);
      expect(frames.pending).toBe(1);
    });

    it.each([
      { direction: 'left', x: 300, y: 300 },
      { direction: 'up', x: 400, y: 200 },
    ])('keeps the loop alive after a move $direction', ({ x, y }) => {
      move(400, 300);
      frames.flush();
      move(x, y);
      frames.flush();

      expect(frames.pending).toBe(1);
    });

    it.each([
      { axis: 'x', x: 0.4, y: 0 },
      { axis: 'y', x: 0, y: 0.4 },
    ])('treats a gap of exactly the tolerance on  as caught up', ({ x, y }) => {
      move(0, 0);
      frames.flush();
      move(x, y);
      frames.flush();

      expect(frames.pending).toBe(0);
    });

    it('books one frame for a burst of moves', () => {
      move(120, 120);
      frames.flush();
      move(600, 400);
      move(610, 405);

      expect(frames.requestAnimationFrame).toHaveBeenCalledTimes(2);
    });

    it('cancels the booked frame and hides the trail when the pointer leaves', () => {
      move(120, 120);
      frames.flush();
      move(600, 400);
      leave();

      expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(frames.lastHandle);
      expect(isOn()).toBe(false);
    });

    it('leaves without cancelling when no frame is booked', () => {
      move(120, 120);
      frames.flush();
      leave();

      expect(frames.cancelAnimationFrame).not.toHaveBeenCalled();
    });

    it('teleports again when the pointer comes back', () => {
      move(120, 120);
      frames.flush();
      move(600, 400);
      leave();
      move(900, 40);
      frames.flush();

      expect(isOn()).toBe(true);
      expect(trail()).toStrictEqual(Array.from({ length: CURSOR_DOTS }, () => '900.0px 40.0px'));
    });

    it('stops following the pointer once destroyed', () => {
      move(120, 120);
      frames.flush();
      move(600, 400);
      render.fixture.destroy();

      expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(frames.lastHandle);

      move(700, 500);
      leave();

      expect(frames.requestAnimationFrame).toHaveBeenCalledTimes(2);
      expect(isOn()).toBe(true);
    });
  });

  it('listens passively so scrolling never waits on the trail', async () => {
    let addEventListener: ReturnType<typeof spyOnOwnMethod<HTMLElement, 'addEventListener'>> | undefined;

    await create(FINE_POINTER, () => {
      addEventListener = spyOnOwnMethod(TestBed.inject(DOCUMENT).documentElement, 'addEventListener');
    });

    expect(addEventListener?.mock.calls).toStrictEqual([
      ['pointermove', expect.any(Function), { passive: true }],
      ['pointerleave', expect.any(Function), { passive: true }],
    ]);
  });

  it('never follows the pointer under reduced motion', async () => {
    await create({ hover: true, reduced: true });
    move(300, 300);

    expect(isOn()).toBe(false);
    expect(frames.requestAnimationFrame).not.toHaveBeenCalled();
  });
});
