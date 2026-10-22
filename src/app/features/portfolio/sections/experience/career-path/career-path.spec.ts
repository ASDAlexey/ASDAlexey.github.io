import { beforeEach, describe, expect, it } from 'vitest';
import { mockValueProp } from 'vitest-auto-spy';
import { type ShallowRender, hostElement, renderShallow, setInputs, stable } from 'vitest-auto-spy/angular';
import { type ObserverStub, resizeEntry, stubResizeObserver } from 'vitest-auto-spy/dom-stubs';

import { CareerPath } from './career-path';
import { MIN_PATH_HEIGHT, PATH_LEFT, PATH_RIGHT, PATH_WIDTH } from './career-path.constant';

describe(CareerPath, () => {
  let observers: ObserverStub<ResizeObserverEntry, Element>;

  // The host is measured in afterNextRender, which only a stable() pass runs.
  const renderMeasured = async (count: number): Promise<ShallowRender<CareerPath>> => {
    const rendered = renderShallow(CareerPath, { inputs: { count } });

    await stable(rendered.fixture);

    return rendered;
  };

  const renderResized = async ({ count, height }: { count: number; height: number }): Promise<CareerPath> => {
    const { fixture, component } = await renderMeasured(count);

    observers.last.emit([resizeEntry(hostElement(fixture), { width: PATH_WIDTH, height })]);

    return component;
  };

  beforeEach(() => {
    observers = stubResizeObserver();
  });

  it('draws nothing until the host has been measured', async () => {
    const { component } = await renderMeasured(4);

    expect({ nodes: component.nodes(), d: component.d(), offsetPath: component.offsetPath() }).toStrictEqual({
      nodes: [],
      d: '',
      offsetPath: 'none',
    });
  });

  it('observes its own host', async () => {
    const { fixture } = await renderMeasured(4);

    expect(observers.last.targets).toStrictEqual([hostElement(fixture)]);
  });

  it('mirrors the rounded measured height into the SVG geometry', async () => {
    const component = await renderResized({ count: 4, height: 800.4 });

    expect(component.height).toHaveSignalValue(800);
    expect(component.viewBox).toHaveSignalValue('0 0 34 800');
  });

  it('runs the curve from edge to edge through a stop per role on alternating sides, each lit where the runner reaches it and clamped at the end of the scroll range', async () => {
    const { fixture, component } = await renderMeasured(4);

    observers.last.emit([resizeEntry(hostElement(fixture), { width: PATH_WIDTH, height: 800 })]);
    const d = 'M 9 0 L 9 100 C 9 200, 25 200, 25 300 C 25 400, 9 400, 9 500 C 9 600, 25 600, 25 700 L 25 800';

    expect(component.nodes).toHaveSignalValue([
      { index: 0, x: PATH_LEFT, y: 100, litRange: 'contain 13% contain 19%' },
      { index: 1, x: PATH_RIGHT, y: 300, litRange: 'contain 38% contain 44%' },
      { index: 2, x: PATH_LEFT, y: 500, litRange: 'contain 63% contain 69%' },
      { index: 3, x: PATH_RIGHT, y: 700, litRange: 'contain 88% contain 94%' },
    ]);
    expect(component.d).toHaveSignalValue(d);
    expect(component.offsetPath).toHaveSignalValue(`path('${d}')`);

    await setInputs(fixture, { count: 10 });
    observers.last.emit([resizeEntry(hostElement(fixture), { width: PATH_WIDTH, height: 1000 })]);

    expect(component.nodes().at(-1)?.litRange).toBe('contain 95% contain 100%');
  });

  it('draws a single stop on the shortest host worth drawing', async () => {
    const component = await renderResized({ count: 1, height: MIN_PATH_HEIGHT });

    expect(component.nodes).toHaveSignalValue([{ index: 0, x: PATH_LEFT, y: 40, litRange: 'contain 50% contain 56%' }]);
    expect(component.d).toHaveSignalValue('M 9 0 L 9 40 L 9 80');
  });

  it('disconnects the observer when destroyed', async () => {
    const { fixture } = await renderMeasured(4);

    fixture.destroy();

    expect(observers.last.disconnected).toBe(true);
  });

  it('measures the host once where ResizeObserver does not exist', async () => {
    mockValueProp(globalThis, 'ResizeObserver', undefined);
    const { fixture, component } = renderShallow(CareerPath, { inputs: { count: 4 }, detectChanges: false });

    mockValueProp(hostElement(fixture), 'clientHeight', 120);
    await stable(fixture);

    expect(component.height).toHaveSignalValue(120);
    expect(observers.instances).toStrictEqual([]);
  });
});
