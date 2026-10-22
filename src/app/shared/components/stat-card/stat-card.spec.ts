import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, mockValueProp } from 'vitest-auto-spy';
import { type ShallowRender, hostElement, renderShallow, setInputs, stable } from 'vitest-auto-spy/angular';
import {
  type AnimationFrameStub,
  type ObserverStub,
  intersectionEntry,
  stubAnimationFrame,
  stubIntersectionObserver,
} from 'vitest-auto-spy/dom-stubs';

import { type Stat } from '@core/models/portfolio.interface';

import { StatCard } from './stat-card';
import { STAT_OBSERVER_OPTIONS } from './stat-card.constant';
import { NUMERIC_STAT, TEXT_STAT } from './stat-card.mock';

const ANIMATION_START_MS = 100;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

describe(StatCard, () => {
  let render: ShallowRender<StatCard>;
  let observers: ObserverStub<IntersectionObserverEntry, Element>;
  let frames: AnimationFrameStub;

  const reducedMotion = (reduced: boolean): void => {
    mockValueProp(globalThis, 'matchMedia', (query: string) =>
      createMock<MediaQueryList>({ matches: reduced && query === REDUCED_MOTION_QUERY }),
    );
  };

  const create = async (stat: Stat = NUMERIC_STAT): Promise<StatCard> => {
    render = renderShallow(StatCard, { inputs: { stat } });
    await stable(render.fixture);
    frames = stubAnimationFrame({ mode: 'queued' });

    return render.component;
  };

  const cross = (isIntersecting: boolean): void => {
    observers.last.emit([intersectionEntry(hostElement(render.fixture), isIntersecting)]);
  };

  beforeEach(() => {
    reducedMotion(false);
    observers = stubIntersectionObserver();
    mockValueProp(performance, 'now', () => ANIMATION_START_MS);
  });

  describe('a numeric stat', () => {
    it('observes its host and starts at zero', async () => {
      const component = await create();

      expect(observers.last.targets).toStrictEqual([hostElement(render.fixture)]);
      expect(observers.last.options).toBe(STAT_OBSERVER_OPTIONS);
      expect(component.display).toHaveSignalValue('0');
    });

    it('counts up with an ease-out curve on entry', async () => {
      const component = await create();

      cross(true);
      frames.flush(ANIMATION_START_MS + 800);

      expect(component.display).toHaveSignalValue('12');
      expect(frames.pending).toBe(1);
    });

    it('lands on the target and stops requesting frames', async () => {
      const component = await create();

      cross(true);
      frames.flush(ANIMATION_START_MS + 1600);

      expect(component.display).toHaveSignalValue('14');
      expect(frames.pending).toBe(0);
    });

    it('cancels the run and resets to zero on exit, staying connected', async () => {
      const component = await create();

      cross(true);
      frames.flush(ANIMATION_START_MS + 800);
      cross(false);

      expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(frames.lastHandle);
      expect(component.display).toHaveSignalValue('0');
      expect(observers.last.disconnected).toBe(false);
    });

    it('restarts a run already in flight on a repeated entry', async () => {
      await create();

      cross(true);

      const firstRun = frames.lastHandle;

      cross(true);

      expect(frames.cancelAnimationFrame).toHaveBeenCalledExactlyOnceWith(firstRun);
      expect(frames.pending).toBe(1);
    });

    it('animates when the platform has no matchMedia', async () => {
      mockValueProp(globalThis, 'matchMedia', undefined);
      await create();

      expect(observers.instances).toHaveLength(1);
    });
  });

  describe('without the animation', () => {
    it('shows the final value at once without IntersectionObserver', async () => {
      mockValueProp(globalThis, 'IntersectionObserver', undefined);

      const component = await create();

      expect(component.display).toHaveSignalValue('14');
    });

    it('shows a symbol or blank space verbatim, without a ring even after a percentage sign, and never observes', async () => {
      const component = await create({ ...TEXT_STAT, suffix: '%' });

      expect(component.display).toHaveSignalValue(TEXT_STAT.value);
      expect(component.hasRing).toHaveSignalValue(false);

      await setInputs(render.fixture, { stat: { ...TEXT_STAT, value: '   ' } });

      expect(component.display).toHaveSignalValue('   ');
      expect(observers.instances).toHaveLength(0);
    });
  });

  describe('the ring', () => {
    it('is skipped for a plain count and drawn for a range ending in a percentage', async () => {
      const component = await create();

      expect(component.hasRing).toHaveSignalValue(false);

      await setInputs(render.fixture, { stat: { ...NUMERIC_STAT, suffix: '–100%' } });

      expect(component.hasRing).toHaveSignalValue(true);
    });

    it('draws the ring for a percentage, offsetting the arc by the share still to go', async () => {
      reducedMotion(true);

      const component = await create({ ...NUMERIC_STAT, value: '40', suffix: '%' });

      expect(component.hasRing).toHaveSignalValue(true);
      expect(component.ringOffset).toHaveSignalValue(0.6);
    });
  });
});
