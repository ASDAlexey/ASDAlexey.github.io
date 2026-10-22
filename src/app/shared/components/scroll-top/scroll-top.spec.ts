import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import { narrow } from 'vitest-auto-spy';
import { mockValueProp, renderShallow } from 'vitest-auto-spy/angular';
import { provideDocumentDouble } from 'vitest-auto-spy/angular/doubles';

import { ScrollTop } from './scroll-top';
import { SCROLL_TOP_THRESHOLD } from './scroll-top.constant';

describe(ScrollTop, () => {
  let component: ScrollTop;
  let doc: Document;
  let scrollTo: Mock<(options?: ScrollToOptions) => void>;

  const scroll = (scrollY: number): void => {
    mockValueProp(narrow.defined(doc.defaultView), 'scrollY', scrollY);
    component.onScroll();
  };

  beforeEach(() => {
    scrollTo = vi.fn<(options?: ScrollToOptions) => void>();
    component = renderShallow(ScrollTop, { providers: [provideDocumentDouble({ defaultView: {} })] }).component;
    doc = TestBed.inject(DOCUMENT);
    mockValueProp(narrow.defined(doc.defaultView), 'scrollTo', scrollTo);
  });

  it('starts hidden', () => {
    expect(component.visible).toHaveSignalValue(false);
  });

  it.each([
    { scrollY: SCROLL_TOP_THRESHOLD, visible: false },
    { scrollY: SCROLL_TOP_THRESHOLD + 1, visible: true },
  ])('sets visible to $visible at scrollY $scrollY', ({ scrollY, visible }) => {
    scroll(scrollY);

    expect(component.visible).toHaveSignalValue(visible);
  });

  it('hides the button when there is no window', () => {
    scroll(SCROLL_TOP_THRESHOLD + 1);
    mockValueProp(doc, 'defaultView', null);
    component.onScroll();

    expect(component.visible).toHaveSignalValue(false);
  });

  it('scrolls the window smoothly to the top', () => {
    component.scrollToTop();

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ top: 0, behavior: 'smooth' });
  });

  it('does nothing on scroll-to-top without a window', () => {
    mockValueProp(doc, 'defaultView', null);

    expect(() => {
      component.scrollToTop();
    }).not.toThrow();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
