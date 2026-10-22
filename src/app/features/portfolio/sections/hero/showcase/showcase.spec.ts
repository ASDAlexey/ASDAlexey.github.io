import { describe, expect, it, vi } from 'vitest';
import { createMock } from 'vitest-auto-spy';
import { type ShallowRender, hostElement, renderShallow } from 'vitest-auto-spy/angular';
import { type PlatformOverrides, provideDocumentDouble } from 'vitest-auto-spy/angular/doubles';
import { stubElementRect } from 'vitest-auto-spy/dom-stubs';

import { HeroShowcase } from './showcase';
import { SHOWCASE_CHIPS, showcaseGutter } from './showcase.constant';

const REST = 'rotateX(9deg) rotateY(0deg)';
const HOST_RECT = { x: 100, y: 50, width: 200, height: 100 };

const pointerMove = (pointerType: string): PointerEvent => new PointerEvent('pointermove', { pointerType, clientX: 250, clientY: 75 });

const renderShowcase = (defaultView: PlatformOverrides<Document>['defaultView']): ShallowRender<HeroShowcase> => {
  const rendered = renderShallow(HeroShowcase, { providers: [provideDocumentDouble({ defaultView })] });

  stubElementRect(hostElement(rendered.fixture), HOST_RECT);

  return rendered;
};

const matchMediaAnswering = (matches: boolean): ((query: string) => MediaQueryList) =>
  vi.fn<(query: string) => MediaQueryList>().mockReturnValue(createMock<MediaQueryList>({ matches }));

describe(HeroShowcase, () => {
  describe('editor', () => {
    it('opens hero.ts with the hint showing and an empty coverage ring gap', () => {
      const { component } = renderShallow(HeroShowcase);

      expect({ active: component.active(), touched: component.touched(), cueVisible: component.cueVisible() }).toStrictEqual({
        active: 'ts',
        touched: false,
        cueVisible: true,
      });
      expect(component.gutter).toHaveSignalValue(showcaseGutter(15));
      expect(component.ringCircumference).toBeCloseTo(163.363, 3);
      expect(component.ringOffset).toHaveSignalValue(0);
    });

    it('builds the modifier classes of every chip from its tone and position', () => {
      expect(renderShallow(HeroShowcase).component.chips).toStrictEqual(
        SHOWCASE_CHIPS.map((chip) => ({ ...chip, modifiers: `chip--${chip.tone} chip--${chip.pos}` })),
      );
    });

    it('marks every tab but the open one as a hint, and the spec tab as the lead, until a tab is used', () => {
      expect(renderShallow(HeroShowcase).component.tabs).toHaveSignalValue([
        { key: 'ts', name: 'hero.ts', hint: false, lead: false, on: true },
        { key: 'spec', name: 'hero.spec.ts', hint: true, lead: true, on: false },
        { key: 'html', name: 'hero.html', hint: true, lead: false, on: false },
        { key: 'scss', name: 'hero.scss', hint: true, lead: false, on: false },
      ]);
    });

    it('opens the selected file and drops every hint', () => {
      const { component } = renderShallow(HeroShowcase);

      component.select('html');

      expect({ active: component.active(), touched: component.touched(), cueVisible: component.cueVisible() }).toStrictEqual({
        active: 'html',
        touched: true,
        cueVisible: false,
      });
      expect(component.gutter).toHaveSignalValue(showcaseGutter(13));
      expect(component.tabs().map(({ hint, lead, on }) => ({ hint, lead, on }))).toStrictEqual([
        { hint: false, lead: false, on: false },
        { hint: false, lead: false, on: false },
        { hint: false, lead: false, on: true },
        { hint: false, lead: false, on: false },
      ]);
    });

    it('hides the cue and the lead once the spec tab is open, even before any interaction', () => {
      const { component } = renderShallow(HeroShowcase);

      component.active.set('spec');

      expect(component.cueVisible).toHaveSignalValue(false);
      expect(component.tabs().map(({ hint, lead }) => ({ hint, lead }))).toStrictEqual([
        { hint: true, lead: false },
        { hint: false, lead: false },
        { hint: true, lead: false },
        { hint: true, lead: false },
      ]);
    });
  });

  describe('tilt', () => {
    it('leans the stage toward a mouse pointer and rests again when it leaves', () => {
      const { component } = renderShowcase({ matchMedia: matchMediaAnswering(false) });

      component.onPointerMove(pointerMove('mouse'));

      expect(component.stageTransform).toHaveSignalValue('rotateX(10.5deg) rotateY(1.5deg)');

      component.onPointerLeave();

      expect(component.stageTransform).toHaveSignalValue(REST);
    });

    it('asks for the reduced-motion preference and stays at rest when it is set', () => {
      const matchMedia = matchMediaAnswering(true);
      const { component } = renderShowcase({ matchMedia });

      component.onPointerMove(pointerMove('mouse'));

      expect(matchMedia).toHaveBeenCalledExactlyOnceWith('(prefers-reduced-motion: reduce)');
      expect(component.stageTransform).toHaveSignalValue(REST);
    });

    it('ignores a touch pointer', () => {
      const { component } = renderShowcase({ matchMedia: matchMediaAnswering(false) });

      component.onPointerMove(pointerMove('touch'));

      expect(component.stageTransform).toHaveSignalValue(REST);
    });

    it.each([
      { platform: 'without a window', defaultView: null },
      { platform: 'without matchMedia', defaultView: { matchMedia: undefined } },
    ])('treats a platform $platform as having no motion preference', ({ defaultView }) => {
      const { component } = renderShowcase(defaultView);

      component.onPointerMove(pointerMove('mouse'));

      expect(component.stageTransform).toHaveSignalValue('rotateX(10.5deg) rotateY(1.5deg)');
    });

    it('stays at rest while the host has no width to measure against', () => {
      const { fixture, component } = renderShowcase({ matchMedia: matchMediaAnswering(false) });

      stubElementRect(hostElement(fixture), { height: 100 });
      component.onPointerMove(pointerMove('mouse'));

      expect(component.stageTransform).toHaveSignalValue(REST);
    });
  });
});
