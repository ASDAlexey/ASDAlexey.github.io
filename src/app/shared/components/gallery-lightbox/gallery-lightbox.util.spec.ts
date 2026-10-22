import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { createAutoMock, mockValueProp, settleDynamicImport } from 'vitest-auto-spy';

import { type SwiperHandle, registerSwiper, swiperOf, toWebp } from './gallery-lightbox.util';

vi.mock('swiper/element/bundle', () => ({ register: vi.fn<() => void>() }));

describe('gallery-lightbox util', () => {
  describe(toWebp, () => {
    it.each([
      { name: 'swaps an AVIF path for its WebP twin', src: '/my-projects/demo/ru/1.avif', expected: '/my-projects/demo/ru/1.webp' },
      { name: 'leaves an AVIF extension mid-path alone', src: '/demo/1.avif.svg', expected: '/demo/1.avif.svg' },
    ])('$name', ({ src, expected }) => {
      expect(toWebp(src)).toBe(expected);
    });
  });

  describe(swiperOf, () => {
    it('finds nothing without a dialog', () => {
      expect(swiperOf(undefined)).toBeUndefined();
    });

    it('finds nothing in a dialog without a carousel', () => {
      expect(swiperOf(TestBed.inject(DOCUMENT).createElement('dialog'))).toBeUndefined();
    });

    it('returns the instance of an upgraded carousel', () => {
      const document = TestBed.inject(DOCUMENT);
      const dialog = document.createElement('dialog');
      const host = document.createElement('swiper-container');
      const swiper = createAutoMock<SwiperHandle>({ activeIndex: 0 });

      mockValueProp(host, 'swiper', swiper);
      dialog.append(host);

      expect(swiperOf(dialog)).toBe(swiper);
    });
  });

  describe(registerSwiper, () => {
    it('defines the swiper element once the chunk lands', async () => {
      await registerSwiper();

      const { register } = await settleDynamicImport(() => import('swiper/element/bundle'));

      expect(register).toHaveBeenCalledExactlyOnceWith();
    });
  });
});
