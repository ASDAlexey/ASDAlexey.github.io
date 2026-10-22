import { DOCUMENT } from '@angular/common';
import { ElementRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type Spy,
  createAutoMock,
  createMock,
  flushEventLoop,
  mockReadonlyProp,
  mockValueProp,
  settleDynamicImport,
  spyOnVoidMethod,
} from 'vitest-auto-spy';
import { renderShallow } from 'vitest-auto-spy/angular';

import { GalleryLightbox } from './gallery-lightbox';
import { SLIDES } from './gallery-lightbox.mock';
import { type SwiperHandle } from './gallery-lightbox.util';

vi.mock('swiper/element/bundle', () => ({ register: vi.fn<() => void>() }));

describe(GalleryLightbox, () => {
  let component: GalleryLightbox;

  beforeEach(() => {
    component = renderShallow(GalleryLightbox, { inputs: { slides: SLIDES } }).component;
  });

  it('opens and closes safely before the dialog is rendered', async () => {
    component.open();
    component.close();
    await flushEventLoop();

    expect(component.opened).toHaveSignalValue(true);
  });

  it('marks itself closed on the native close event', () => {
    component.opened.set(true);
    component.onClosed();

    expect(component.opened).toHaveSignalValue(false);
  });

  it('starts closed and ignores a slide change before the dialog is rendered', () => {
    component.onSlideChange();

    expect(component.opened).toHaveSignalValue(false);
    expect(component.index).toHaveSignalValue(0);
  });

  it('steps the counter before the dialog is rendered', () => {
    component.step(1);

    expect(component.index).toHaveSignalValue(1);
  });

  describe('with the dialog rendered', () => {
    let dialog: HTMLDialogElement;

    const addSwiper = (activeIndex = 0): Spy<SwiperHandle> => {
      const swiper = createAutoMock<SwiperHandle>({ activeIndex });
      const host = TestBed.inject(DOCUMENT).createElement('swiper-container');

      mockValueProp(host, 'swiper', swiper);
      dialog.append(host);

      return swiper;
    };

    beforeEach(() => {
      dialog = TestBed.inject(DOCUMENT).createElement('dialog');
      mockReadonlyProp(component, 'dialog', signal(new ElementRef(dialog)));
    });

    it('shows the modal from the first slide and fetches the carousel', async () => {
      const showModal = spyOnVoidMethod(dialog, 'showModal');

      component.index.set(1);
      component.open();
      await flushEventLoop();

      const { register } = await settleDynamicImport(() => import('swiper/element/bundle'));

      expect(showModal).toHaveBeenCalledExactlyOnceWith();
      expect(register).toHaveBeenCalledExactlyOnceWith();
      expect(component.index).toHaveSignalValue(0);
      expect(component.opened).toHaveSignalValue(true);
    });

    it('closes on a click on the backdrop', () => {
      const close = spyOnVoidMethod(dialog, 'close');

      component.onBackdropClick(createMock<MouseEvent>({ target: dialog, currentTarget: dialog }));

      expect(close).toHaveBeenCalledExactlyOnceWith();
    });

    it('stays open on a click inside the figure', () => {
      const close = spyOnVoidMethod(dialog, 'close');
      const figure = TestBed.inject(DOCUMENT).createElement('figure');

      component.onBackdropClick(createMock<MouseEvent>({ target: figure, currentTarget: dialog }));

      expect(close).not.toHaveBeenCalled();
    });

    it('follows a swipe back into the counter', () => {
      addSwiper(1);
      component.onSlideChange();

      expect(component.index).toHaveSignalValue(1);
    });

    it('steps back to the first slide', () => {
      const swiper = addSwiper();

      component.index.set(1);
      component.step(-1);

      expect(swiper.slideTo).toHaveBeenCalledExactlyOnceWith(0);
      expect(component.index).toHaveSignalValue(0);
    });

    it.each([
      { name: 'before the first slide', from: 0, delta: -1 },
      { name: 'past the last slide', from: SLIDES.length - 1, delta: 1 },
    ])('does not step $name', ({ from, delta }) => {
      const swiper = addSwiper();

      component.index.set(from);
      component.step(delta);

      expect(swiper.slideTo).not.toHaveBeenCalled();
      expect(component.index).toHaveSignalValue(from);
    });
  });
});
