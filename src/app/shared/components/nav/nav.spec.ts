import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { createMock, mockValueProp, spyOnVoidMethod } from 'vitest-auto-spy';
import { type ShallowRender, hostElement, renderShallow, stable } from 'vitest-auto-spy/angular';
import { provideDocumentDouble } from 'vitest-auto-spy/angular/doubles';
import { type ObserverStub, intersectionEntry, stubIntersectionObserver } from 'vitest-auto-spy/dom-stubs';

import { Nav } from './nav';
import { NAV_SECTION_IDS, NAV_SPY_OPTIONS } from './nav.constant';

const [ABOUT, EXPERIENCE, PROJECTS] = NAV_SECTION_IDS;

describe(Nav, () => {
  let render: ShallowRender<Nav>;
  let component: Nav;
  let observers: ObserverStub<IntersectionObserverEntry, Element>;
  let sections: Map<string, HTMLElement>;

  const section = (id: string): HTMLElement => {
    const element = sections.get(id);

    if (!element) {
      throw new Error(`No section #${id} in the page`);
    }

    return element;
  };

  const cross = (...entries: [id: string, isIntersecting: boolean][]): void => {
    observers.last.emit(entries.map(([id, isIntersecting]) => intersectionEntry(section(id), isIntersecting)));
  };

  const addSheet = (): HTMLDialogElement => {
    const sheet = TestBed.inject(DOCUMENT).createElement('dialog');

    sheet.className = 'sheet';
    hostElement(render.fixture).append(sheet);

    return sheet;
  };

  const create = async (ids: readonly string[] = []): Promise<void> => {
    render = renderShallow(Nav, {
      providers: [provideDocumentDouble({ getElementById: (id: string) => sections.get(id) ?? null })],
      beforeCreate: () => {
        const document = TestBed.inject(DOCUMENT);

        for (const id of ids) {
          sections.set(id, Object.assign(document.createElement('section'), { id }));
        }
      },
    });
    component = render.component;
    await stable(render.fixture);
  };

  beforeEach(() => {
    sections = new Map();
    observers = stubIntersectionObserver();
  });

  describe('the section spy', () => {
    beforeEach(async () => {
      await create([ABOUT, EXPERIENCE, PROJECTS]);
    });

    it('observes the sections present in the page and skips the missing one', () => {
      expect(observers.last.targets).toStrictEqual([section(ABOUT), section(EXPERIENCE), section(PROJECTS)]);
      expect(observers.last.options).toBe(NAV_SPY_OPTIONS);
      expect(component.active).toHaveSignalValue('');
    });

    it('picks the last of several entering sections from one batch and ignores a different section leaving', () => {
      cross([ABOUT, true], [EXPERIENCE, true], [PROJECTS, true]);
      cross([ABOUT, false]);

      expect(component.active).toHaveSignalValue(PROJECTS);
    });

    it('clears the highlight when the active section leaves in a batch', () => {
      cross([PROJECTS, true]);
      cross([ABOUT, false], [PROJECTS, false]);

      expect(component.active).toHaveSignalValue('');
    });
  });

  describe('the phone sheet', () => {
    beforeEach(async () => {
      await create();
    });

    it('opens as a modal from the burger', () => {
      const showModal = spyOnVoidMethod(addSheet(), 'showModal');

      expect(component.menuOpen).toHaveSignalValue(false);

      component.openMenu();

      expect(component.menuOpen).toHaveSignalValue(true);
      expect(showModal).toHaveBeenCalledExactlyOnceWith();
    });

    it('opens and closes the menu before the sheet is in the page', () => {
      component.openMenu();
      component.closeMenu();

      expect(component.menuOpen).toHaveSignalValue(true);
    });

    it('marks the menu closed once the sheet has closed', () => {
      component.openMenu();
      component.onSheetClose();

      expect(component.menuOpen).toHaveSignalValue(false);
    });

    it('closes on a tap on its own padding or backdrop', () => {
      const sheet = addSheet();
      const close = spyOnVoidMethod(sheet, 'close');

      component.onSheetClick(createMock<MouseEvent>({ target: sheet, currentTarget: sheet }));

      expect(close).toHaveBeenCalledExactlyOnceWith();
    });

    it('stays open on a tap on a link inside it', () => {
      const sheet = addSheet();
      const close = spyOnVoidMethod(sheet, 'close');
      const link = TestBed.inject(DOCUMENT).createElement('a');

      component.onSheetClick(createMock<MouseEvent>({ target: link, currentTarget: sheet }));

      expect(close).not.toHaveBeenCalled();
    });
  });

  it('spies on nothing where IntersectionObserver is missing', async () => {
    mockValueProp(globalThis, 'IntersectionObserver', undefined);
    await create([ABOUT]);

    expect(observers.instances).toHaveLength(0);
  });
});
